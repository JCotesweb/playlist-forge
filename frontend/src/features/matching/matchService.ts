import type { Track } from "../../domain/track";
import type { SpotifyTrack } from "./spotifySearch";

export interface Candidate {
  track: SpotifyTrack;
  confidence: number;
  autoEligible: boolean;
}
export interface TrackMatch {
  trackId: string;
  candidates: Candidate[];
  selectedTrack?: SpotifyTrack;
  confidence: number;
  status: "confirmed" | "uncertain" | "notFound" | "excluded";
  selectionMethod?: "auto" | "manual";
}
export const AMBIGUITY_GAP = 5;

export function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Bounded edit distance; long nonidentical strings are never treated as close. */
function similarity(a: string, b: string): number {
  a = normalize(a);
  b = normalize(b);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (Math.max(a.length, b.length) > 256) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        row[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
    previous = row;
  }
  return 1 - previous[b.length] / Math.max(a.length, b.length);
}

const VERSION =
  /\b(live|directo|ac[uú]stic[oa]?|acoustic|remaster\w*|demo|radio edit|remix|cover|instrumental|karaoke|studio|estudio|version|versi[oó]n)\b/iu;

function titleParts(title: string) {
  const suffix = title.match(
    /^(.*?)\s*(?:\s[-–—]\s|\s*\(|\s*\[)([^\])]+)[\])]?$/u,
  );
  return suffix && VERSION.test(suffix[2])
    ? { base: suffix[1], version: suffix[2] }
    : { base: title, version: "" };
}

function score(input: Track, track: SpotifyTrack): Candidate {
  const original = titleParts(input.title);
  const target = titleParts(track.title);
  const title = similarity(original.base, target.base);
  const artist = input.artist
    ? similarity(input.artist, track.artists.join(" "))
    : 0;
  const evidence: number[] = [];
  if (input.album?.trim()) evidence.push(similarity(input.album, track.album));
  const version = input.version?.trim() || original.version;
  // Also recognize likely alternate recordings in the album name.
  const actualVersion =
    target.version || (VERSION.test(track.album) ? track.album : "");
  if (version) evidence.push(similarity(version, actualVersion));
  const optional = evidence.length
    ? evidence.reduce((sum, item) => sum + item, 0) / evidence.length
    : 0;
  const weights =
    50 + (input.artist?.trim() ? 40 : 0) + (evidence.length ? 10 : 0);
  const confidence = Math.floor(
    (100 * (50 * title + 40 * artist + (evidence.length ? 10 * optional : 0))) /
      weights,
  );
  return {
    track,
    confidence,
    autoEligible:
      title === 1 &&
      artist === 1 &&
      evidence.every((item) => item === 1) &&
      (!actualVersion || Boolean(version)) &&
      (!input.version ||
        !original.version ||
        similarity(input.version, original.version) === 1) &&
      (!version || similarity(version, actualVersion) === 1) &&
      // Do not infer identity when the availability is explicitly false.
      track.isPlayable !== false,
  };
}

export function matchTrack(input: Track, results: SpotifyTrack[]): TrackMatch {
  const candidates = results
    .map((track) => score(input, track))
    .sort((a, b) => b.confidence - a.confidence);
  const best = candidates[0];
  const confidence = best?.confidence ?? 0;
  const clear =
    best &&
    confidence >= 95 &&
    best.autoEligible &&
    (!candidates[1] || confidence - candidates[1].confidence > AMBIGUITY_GAP);
  return {
    trackId: input.id,
    candidates,
    confidence,
    status: clear ? "confirmed" : confidence >= 70 ? "uncertain" : "notFound",
    selectedTrack: clear ? best.track : undefined,
    selectionMethod: clear ? "auto" : undefined,
  };
}

export function selectCandidate(
  match: TrackMatch,
  spotifyId: string,
): TrackMatch {
  const candidate = match.candidates.find(
    (item) => item.track.spotifyId === spotifyId,
  );
  if (!candidate || candidate.track.isPlayable === false) return match;
  return {
    ...match,
    status: "confirmed",
    selectedTrack: candidate.track,
    confidence: candidate.confidence,
    selectionMethod: "manual",
  };
}

export function excludeMatch(match: TrackMatch): TrackMatch {
  return {
    ...match,
    status: "excluded",
    selectedTrack: undefined,
    selectionMethod: undefined,
  };
}
