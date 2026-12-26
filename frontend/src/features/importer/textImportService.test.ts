import { describe, expect, test } from "vitest";
import { importText } from "./textImportService";
import { MAX_TRACKS } from "../../domain/track";

describe("text import", () => {
  test("preserves order, original text, row numbers, Unicode and repeated appearances", () => {
    let next = 0;
    const result = importText(
      "  Artista Ñ - Canción á  \r\n\r\n東京 – 夜\rTítulo sin artista\nArtista Ñ - Canción á",
      () => String(++next),
    );
    expect(result.issues).toEqual([]);
    expect(
      result.tracks.map(({ id, artist, title, sourceRow }) => [
        id,
        artist,
        title,
        sourceRow,
      ]),
    ).toEqual([
      ["1", "Artista Ñ", "Canción á", 1],
      ["2", "東京", "夜", 3],
      ["3", undefined, "Título sin artista", 4],
      ["4", "Artista Ñ", "Canción á", 5],
    ]);
    expect(result.tracks[0]).toMatchObject({
      originalText: "  Artista Ñ - Canción á  ",
      source: "text",
    });
  });

  test("does not interpret unspaced punctuation as separators", () => {
    const { tracks, issues } = importText(
      "A-B\nArtista — Título (versión)\nNombre: título",
    );
    expect(tracks.map((track) => track.title)).toEqual([
      "A-B",
      "Título (versión)",
      "Nombre: título",
    ]);
    expect(issues).toEqual([]);
  });

  test("reports ambiguous separators but retains the full title", () => {
    const result = importText("A - B - C\n- Solo título");
    expect(result.tracks.map((track) => track.title)).toEqual([
      "B - C",
      "Solo título",
    ]);
    expect(result.issues).toEqual([
      { code: "ambiguous-separator", severity: "warning", row: 1 },
      { code: "missing-artist", severity: "warning", row: 2 },
    ]);
  });

  test("reports missing titles without silently discarding rows", () => {
    const result = importText("A - B\nA -\n-");
    expect(result.tracks).toHaveLength(1);
    expect(result.issues).toEqual([
      { code: "missing-title", severity: "error", row: 2 },
      { code: "missing-title", severity: "error", row: 3 },
    ]);
  });

  test("rejects empty or whitespace-only input", () => {
    for (const input of ["", " \r\n\t "]) {
      expect(importText(input)).toEqual({
        tracks: [],
        issues: [{ code: "empty", severity: "error" }],
      });
    }
  });

  test("accepts 999 and 1000 tracks but rejects 1001 without truncation", () => {
    for (const size of [MAX_TRACKS - 1, MAX_TRACKS]) {
      const result = importText(Array(size).fill("A - B").join("\n"));
      expect(result.tracks).toHaveLength(size);
      expect(new Set(result.tracks.map((track) => track.id)).size).toBe(size);
      expect(result.issues).toEqual([]);
    }
    expect(
      importText(
        Array(MAX_TRACKS + 1)
          .fill("A - B")
          .join("\n"),
      ),
    ).toEqual({
      tracks: [],
      issues: [{ code: "too-many", severity: "error" }],
    });
  });
});
