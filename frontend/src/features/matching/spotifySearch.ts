import type { Track } from "../../domain/track";

export interface SpotifyTrack {
  spotifyId: string;
  uri: string;
  title: string;
  artists: string[];
  album: string;
  durationMs?: number;
  spotifyUrl: string;
  isPlayable?: boolean;
  explicit?: boolean;
}

export const SEARCH_BATCH = 25;
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
const label = (value: unknown): value is string =>
  typeof value === "string" && Boolean(value.trim()) && value.length <= 2048;

/** Fixed endpoint; no user-controlled URL or query parameters besides q. */
export function searchUrl(track: Track): string {
  const q = [track.title, track.artist, track.album, track.version]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!q || q.length > 1000) throw new Error("query");
  const url = new URL("https://api.spotify.com/v1/search");
  url.search = new URLSearchParams({
    q,
    type: "track",
    limit: "10",
  }).toString();
  return url.href;
}

/** Fail closed on malformed results rather than reporting false absence. */
export function parseSearch(value: unknown): SpotifyTrack[] {
  if (
    !record(value) ||
    !record(value.tracks) ||
    !Array.isArray(value.tracks.items) ||
    value.tracks.items.length > 10
  )
    throw new Error("response");
  const tracks = new Map<string, SpotifyTrack>();
  for (const item of value.tracks.items) {
    if (
      !record(item) ||
      typeof item.id !== "string" ||
      !/^[a-zA-Z0-9]{22}$/.test(item.id) ||
      item.uri !== "spotify:track:" + item.id ||
      !label(item.name) ||
      !record(item.album) ||
      !label(item.album.name) ||
      !Array.isArray(item.artists) ||
      !item.artists.length ||
      item.artists.length > 100 ||
      !item.artists.every(
        (artist: unknown) => record(artist) && label(artist.name),
      )
    )
      throw new Error("response");
    const isPlayable = item.is_playable;
    if (isPlayable !== undefined && typeof isPlayable !== "boolean")
      throw new Error("response");
    tracks.set(item.id, {
      spotifyId: item.id,
      uri: item.uri,
      title: item.name,
      artists: item.artists.map((artist: { name: string }) => artist.name),
      album: item.album.name,
      durationMs:
        typeof item.duration_ms === "number" &&
        Number.isSafeInteger(item.duration_ms) &&
        item.duration_ms >= 0
          ? item.duration_ms
          : undefined,
      spotifyUrl: "https://open.spotify.com/track/" + item.id,
      isPlayable:
        record(item.restrictions) &&
        typeof item.restrictions.reason === "string"
          ? false
          : isPlayable,
      explicit: item.explicit === true,
    });
  }
  return [...tracks.values()];
}
