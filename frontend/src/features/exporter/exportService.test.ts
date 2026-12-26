import Papa from "papaparse";
import { expect, test } from "vitest";
import type { Track } from "../../domain/track";
import {
  exportCsv,
  exportText,
  makeExportFile,
  spotifySearchUrl,
} from "./exportService";

function track(title: string, extra: Partial<Track> = {}): Track {
  return { id: crypto.randomUUID(), title, source: "manual", ...extra };
}

test("plain text preserves appearance order and duplicates and uses one physical line per song", () => {
  const tracks = [
    track("Tema\nparte 2", {
      artist: "Grupo\r\nÑ",
      album: "No TXT",
      version: "Directo",
    }),
    track("東京"),
    track("Tema\nparte 2", { artist: "Grupo\r\nÑ" }),
    track("Otra\u2028parte\u2029final"),
  ];
  expect(exportText(tracks)).toBe(
    "Grupo Ñ - Tema parte 2\n東京\nGrupo Ñ - Tema parte 2\nOtra parte final",
  );
  expect(exportText([])).toBe("");
  expect(makeExportFile(tracks, "txt")).toEqual({
    name: "playlist-forge.txt",
    type: "text/plain;charset=utf-8",
    content: exportText(tracks),
  });
});

test("CSV exports exact approved fields with BOM and safe quoting; never internal metadata", () => {
  const tracks = [
    track('Tema, "parte"\n二', {
      artist: "Grupo Ñ",
      album: "001",
      version: "Directo",
      source: "csv",
      sourceRow: 8,
      originalText: "INTERNAL",
    }),
    track("Otro"),
    track("Otro"),
  ];
  const csv = exportCsv(tracks);
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).not.toContain("INTERNAL");
  const parsed = Papa.parse<string[]>(csv);
  expect(parsed.errors).toEqual([]);
  expect(parsed.data).toEqual([
    ["artist", "title", "album", "version"],
    ["Grupo Ñ", 'Tema, "parte"\n二', "001", "Directo"],
    ["", "Otro", "", ""],
    ["", "Otro", "", ""],
  ]);
  expect(makeExportFile(tracks, "csv")).toEqual({
    name: "playlist-forge.csv",
    type: "text/csv;charset=utf-8",
    content: csv,
  });
});

test("CSV neutralizes dangerous prefixes in every field and maintains cell boundaries", () => {
  const dangerous = [
    "=1+1",
    "+1",
    "-1",
    "@test",
    "\ttext",
    "\rtext",
    "\ntext",
    "  =1",
    "＝1",
    "＋1",
    "－1",
    "＠1",
    "\uFEFF@x",
    '=1";,=2',
  ];
  const tracks = dangerous.map((value) =>
    track(value, { artist: value, album: value, version: value }),
  );
  const parsed = Papa.parse<string[]>(exportCsv(tracks));
  expect(parsed.errors).toEqual([]);
  expect(parsed.data).toHaveLength(dangerous.length + 1);
  expect(parsed.data.slice(1)).toEqual(
    dangerous.map((value) => Array(4).fill("'" + value)),
  );
  // Important: only the serialized output changes, not the user's draft.
  expect(tracks.map((item) => item.title)).toEqual(dangerous);
  expect(
    Papa.parse<string[]>(exportCsv([track('Texto, "=1"')])).data[1][1],
  ).toBe('Texto, "=1"');
});

test("manual searches use fixed HTTPS origin, one encoded query segment and no external IDs", () => {
  const item = track("Tema /? # &", { artist: "Grupo Ñ", version: "Directo" });
  const result = spotifySearchUrl(item)!;
  const url = new URL(result);
  expect(url.origin).toBe("https://open.spotify.com");
  expect(url.search).toBe("");
  expect(url.hash).toBe("");
  expect(decodeURIComponent(url.pathname.slice("/search/".length))).toBe(
    "Grupo Ñ Tema /? # & Directo",
  );
  expect(spotifySearchUrl(track(".."))).toBeNull();
  expect(spotifySearchUrl(track("."))).toBeNull();
  expect(spotifySearchUrl(track(" "))).toBeNull();
  expect(spotifySearchUrl(track("A".repeat(513)))).toBeNull();
  expect(spotifySearchUrl(track("A".repeat(512)))).not.toBeNull();
  expect(spotifySearchUrl(track("A\uD800"))).toContain("%EF%BF%BD");
});
