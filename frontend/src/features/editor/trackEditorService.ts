import { MAX_TRACKS, type Track } from "../../domain/track";

export interface TrackFields {
  title: string;
  artist: string;
  album: string;
  version: string;
}

export type TrackChange =
  | { type: "add"; id: string; fields: TrackFields }
  | { type: "update"; id: string; fields: TrackFields }
  | { type: "remove"; ids: string[] }
  | { type: "move"; id: string; direction: -1 | 1 };

export function fieldsOf(track?: Track): TrackFields {
  return {
    title: track?.title ?? "",
    artist: track?.artist ?? "",
    album: track?.album ?? "",
    version: track?.version ?? "",
  };
}

/** Validate and apply a user-approved change without mutating the draft. */
export function applyTrackChange(
  tracks: Track[],
  change: TrackChange,
): Track[] {
  switch (change.type) {
    case "add":
    case "update": {
      const title = change.fields.title.trim();
      if (!title) return tracks;
      const fields = {
        title,
        artist: change.fields.artist.trim() || undefined,
        album: change.fields.album.trim() || undefined,
        version: change.fields.version.trim() || undefined,
      };
      if (change.type === "add") {
        if (
          tracks.length >= MAX_TRACKS ||
          tracks.some((track) => track.id === change.id)
        )
          return tracks;
        return [...tracks, { ...fields, id: change.id, source: "manual" }];
      }
      const existing = tracks.find((track) => track.id === change.id);
      if (!existing) return tracks;
      return tracks.map((track) =>
        track.id === change.id ? { ...track, ...fields } : track,
      );
    }
    case "remove": {
      const ids = new Set(change.ids);
      const remaining = tracks.filter((track) => !ids.has(track.id));
      return remaining.length === tracks.length ? tracks : remaining;
    }
    case "move": {
      const index = tracks.findIndex((track) => track.id === change.id);
      const target = index + change.direction;
      if (index < 0 || target < 0 || target >= tracks.length) return tracks;
      const moved = [...tracks];
      [moved[index], moved[target]] = [moved[target], moved[index]];
      return moved;
    }
  }
}

export interface DuplicateGroup {
  tracks: Track[];
}

// Compare only normalized text. Keep accents, punctuation and explicit versions;
// JSON serialization separates fields even if a user enters separator characters.
function duplicateKey(track: Track): string {
  return JSON.stringify(
    [track.title, track.artist, track.album, track.version].map((value) =>
      (value ?? "").normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase(),
    ),
  );
}

/** Potential duplicates, in draft order. Never delete or preselect automatically. */
export function findDuplicateGroups(tracks: Track[]): DuplicateGroup[] {
  const groups = new Map<string, Track[]>();
  for (const track of tracks) {
    const key = duplicateKey(track);
    const group = groups.get(key);
    if (group) group.push(track);
    else groups.set(key, [track]);
  }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({ tracks: group }));
}
