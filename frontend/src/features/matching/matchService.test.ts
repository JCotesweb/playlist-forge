import { expect, test } from "vitest";
import type { Track } from "../../domain/track";
import {
  excludeMatch,
  matchTrack,
  normalize,
  selectCandidate,
} from "./matchService";
import { parseSearch, searchUrl, type SpotifyTrack } from "./spotifySearch";

const input: Track = {
  id: "1",
  title: "Canción",
  artist: "Grupo",
  source: "manual",
};
const candidate: SpotifyTrack = {
  spotifyId: "a".repeat(22),
  uri: "spotify:track:" + "a".repeat(22),
  title: "Cancion",
  artists: ["Grupo"],
  album: "Album",
  spotifyUrl: "https://open.spotify.com/track/" + "a".repeat(22),
};
const item = {
  id: candidate.spotifyId,
  uri: candidate.uri,
  name: candidate.title,
  artists: [{ name: "Grupo" }],
  album: { name: "Album" },
  duration_ms: 123,
  explicit: true,
  is_playable: true,
};

test("exact normalized title and artist confirm without altering the input or metadata", () => {
  expect(normalize(" CANCión ¡新曲! ")).toBe("cancion 新曲");
  const result = matchTrack(input, [candidate]);
  expect(result).toMatchObject({
    confidence: 100,
    status: "confirmed",
    selectionMethod: "auto",
    selectedTrack: candidate,
  });
  expect(input.title).toBe("Canción");
  expect(candidate.title).toBe("Cancion");
});

test.each([
  [{ ...input, artist: undefined }, candidate],
  [input, { ...candidate, title: "Cancion - Live" }],
  [input, { ...candidate, title: "Cancion (2011 Remaster)" }],
  [input, { ...candidate, album: "Live in Madrid" }],
  [{ ...input, version: "Live" }, candidate],
  [{ ...input, album: "Otro álbum" }, candidate],
  [input, { ...candidate, artists: ["Grupo", "Invitado"] }],
  [input, { ...candidate, title: "Cancionn" }],
  [input, { ...candidate, isPlayable: false }],
  [
    { ...input, title: "Canción - Live", version: "Studio" },
    { ...candidate, title: "Cancion - Studio" },
  ],
])(
  "ambiguous or insufficient evidence never confirms automatically",
  (track, result) => {
    expect(matchTrack(track, [result]).status).not.toBe("confirmed");
  },
);

test("specified identical version and album qualify; two close candidates do not", () => {
  expect(
    matchTrack({ ...input, version: "Live", album: "Album" }, [
      { ...candidate, title: "Cancion - Live" },
    ]).status,
  ).toBe("confirmed");
  const another = { ...candidate, spotifyId: "b".repeat(22), album: "Other" };
  const match = matchTrack(input, [candidate, another]);
  expect(match.status).toBe("uncertain");
  expect(selectCandidate(match, another.spotifyId)).toMatchObject({
    status: "confirmed",
    selectionMethod: "manual",
    selectedTrack: another,
  });
  expect(excludeMatch(match)).toMatchObject({
    status: "excluded",
    selectedTrack: undefined,
  });
  expect(selectCandidate(match, "invalid")).toBe(match);
});

test("unrelated tracks and empty results are not reliable; low score manual selection allowed, unavailable blocked", () => {
  expect(matchTrack(input, []).status).toBe("notFound");
  const unrelated = { ...candidate, title: "ZZZ", artists: ["XXX"] };
  const match = matchTrack(input, [unrelated]);
  expect(match.status).toBe("notFound");
  expect(selectCandidate(match, unrelated.spotifyId).status).toBe("confirmed");
  const unavailable = matchTrack(input, [{ ...candidate, isPlayable: false }]);
  expect(selectCandidate(unavailable, candidate.spotifyId)).toBe(unavailable);
  expect(
    matchTrack({ ...input, title: "x".repeat(300) }, [
      { ...candidate, title: "y".repeat(300) },
    ]).status,
  ).toBe("notFound");
});

test("fixed encoded search URL; pathological queries rejected", () => {
  const url = new URL(searchUrl({ ...input, title: "A & limit=100? #" }));
  expect(url.origin + url.pathname).toBe("https://api.spotify.com/v1/search");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: "A & limit=100? # Grupo",
    type: "track",
    limit: "10",
  });
  expect(() => searchUrl({ ...input, title: "x".repeat(1001) })).toThrow();
  expect(() =>
    searchUrl({ ...input, title: " ", artist: undefined }),
  ).toThrow();
});

test("validated compact metadata, duplicate IDs and restrictions; no image or preview retention", () => {
  const parsed = parseSearch({
    tracks: {
      items: [
        {
          ...item,
          preview_url: "https://evil.example",
          album: { ...item.album, images: [] },
        },
        item,
      ],
    },
  });
  expect(parsed).toEqual([
    { ...candidate, durationMs: 123, explicit: true, isPlayable: true },
  ]);
  expect(
    parseSearch({
      tracks: { items: [{ ...item, restrictions: { reason: "market" } }] },
    })[0].isPlayable,
  ).toBe(false);
  expect(parseSearch({ tracks: { items: [] } })).toEqual([]);
  for (const bad of [
    null,
    {},
    { tracks: {} },
    { tracks: { items: Array(11).fill(item) } },
    ...[
      null,
      { ...item, id: "bad" },
      { ...item, uri: "https://evil.example" },
      { ...item, name: " " },
      { ...item, artists: [] },
      { ...item, artists: [{}] },
      { ...item, album: null },
      { ...item, is_playable: "yes" },
    ].map((value) => ({ tracks: { items: [value] } })),
  ])
    expect(() => parseSearch(bad)).toThrow();
});
