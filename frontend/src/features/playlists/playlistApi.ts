import {
  PlaylistFailure,
  validPlaylistId,
  validTrackUri,
  WRITE_BATCH,
  type PlaylistGateway,
  type PlaylistCheckIssue,
} from "./playlistService";

const API = "https://api.spotify.com/v1";
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
type Request = (
  url: string,
  method: "GET" | "POST" | "PUT",
  body?: unknown,
  privacyRepair?: boolean,
) => Promise<unknown>;
const path = (id: string) => {
  if (!validPlaylistId(id)) throw new PlaylistFailure("validation", true);
  return API + "/playlists/" + id;
};
const snapshot = (value: unknown) =>
  typeof value === "string" && value.length > 0 && value.length <= 2048;

function metadata(value: unknown, id: string, owner: string) {
  if (
    !record(value) ||
    value.id !== id ||
    !record(value.owner) ||
    typeof value.owner.id !== "string" ||
    (typeof value.public !== "boolean" && value.public !== null) ||
    typeof value.collaborative !== "boolean" ||
    !snapshot(value.snapshot_id)
  )
    throw new PlaylistFailure("response");
  let issue: PlaylistCheckIssue | undefined;
  if (value.owner.id !== owner) issue = "ownerMismatch";
  else if (value.collaborative !== false) issue = "collaborationMismatch";
  else if (value.public !== false) issue = "visibilityMismatch";
  return { issue, snapshot: value.snapshot_id, visibility: value.public };
}

function page(value: unknown, offset: number, total?: number) {
  if (
    !record(value) ||
    !Number.isSafeInteger(value.total) ||
    typeof value.total !== "number" ||
    value.total < 0 ||
    value.offset !== offset ||
    (total !== undefined && value.total !== total) ||
    !Array.isArray(value.items) ||
    value.items.length !==
      Math.min(WRITE_BATCH, Math.max(0, value.total - offset))
  )
    throw new PlaylistFailure("response");
  return {
    total: value.total,
    uris: value.items.map((row: unknown) => {
      if (!record(row)) return "";
      const item = record(row.item) ? row.item.uri : undefined;
      const legacy = record(row.track) ? row.track.uri : undefined;
      const uri = item ?? legacy;
      if (item !== undefined && legacy !== undefined && item !== legacy)
        return "";
      return validTrackUri(uri) ? uri : "";
    }),
  };
}

/** All destinations are fixed and validated; never follow a provider's next URL. */
export function playlistGateway(
  request: Request,
  owner: string,
  allowPrivacyRepair = false,
): PlaylistGateway {
  let createdId: string | undefined;
  let repairAttempted = false;
  const metaUrl = (id: string) =>
    path(id) +
    "?" +
    new URLSearchParams({
      fields: "id,owner(id),public,collaborative,snapshot_id",
    });
  const itemsUrl = (id: string, offset: number) =>
    path(id) +
    "/items?" +
    new URLSearchParams({
      limit: String(WRITE_BATCH),
      offset: String(offset),
      fields: "total,offset,items(item(uri),track(uri))",
    });
  return {
    async create(plan) {
      const value = await request(API + "/me/playlists", "POST", {
        name: plan.name,
        description: plan.description,
        public: false,
        collaborative: false,
      });
      if (!record(value) || !validPlaylistId(value.id))
        throw new PlaylistFailure("response");
      createdId = value.id;
      return value.id;
    },
    ...(allowPrivacyRepair
      ? {
          async repairPrivacy(id: string) {
            if (id !== createdId || repairAttempted)
              throw new PlaylistFailure("validation", true);
            repairAttempted = true;
            const readMeta = async () => {
              const result = metadata(
                await request(metaUrl(id), "GET", undefined, true),
                id,
                owner,
              );
              if (result.issue && result.issue !== "visibilityMismatch")
                throw new PlaylistFailure(result.issue, true);
              return result;
            };
            const before = await readMeta();
            // Null or already-private does not justify a visibility write.
            if (before.visibility !== true) return false;
            const current = page(
              await request(itemsUrl(id, 0), "GET", undefined, true),
              0,
            );
            if (current.total !== 0)
              throw new PlaylistFailure("initialContent", true);
            const after = await readMeta();
            if (before.snapshot !== after.snapshot)
              throw new PlaylistFailure("snapshotChanged", true);
            if (after.visibility !== true) return false;
            await request(path(id), "PUT", { public: false }, true);
            return true;
          },
        }
      : {}),
    async append(id, uris) {
      if (
        !uris.length ||
        uris.length > WRITE_BATCH ||
        !uris.every(validTrackUri)
      )
        throw new PlaylistFailure("validation", true);
      const value = await request(path(id) + "/items", "POST", { uris });
      if (!record(value) || !snapshot(value.snapshot_id))
        throw new PlaylistFailure("response");
    },
    async inspect(id, maximum) {
      const before = metadata(await request(metaUrl(id), "GET"), id, owner);
      if (before.issue)
        return { compatible: false, uris: [], issue: before.issue };
      const uris: string[] = [];
      let total: number | undefined;
      do {
        const result = page(
          await request(itemsUrl(id, uris.length), "GET"),
          uris.length,
          total,
        );
        total = result.total;
        if (total > maximum)
          return { compatible: false, uris: [], issue: "unexpectedCount" };
        if (result.uris.some((uri) => !uri))
          return { compatible: false, uris: [], issue: "invalidItem" };
        uris.push(...result.uris);
      } while (uris.length < total);
      const after = metadata(await request(metaUrl(id), "GET"), id, owner);
      if (after.issue) return { compatible: false, uris, issue: after.issue };
      if (before.snapshot !== after.snapshot)
        return { compatible: false, uris, issue: "snapshotChanged" };
      return { compatible: true, uris };
    },
  };
}
