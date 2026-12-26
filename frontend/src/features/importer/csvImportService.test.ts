import { createI18n } from "../../i18n/createI18n";
import { describe, expect, test, vi } from "vitest";
import { MAX_TRACKS } from "../../domain/track";
import {
  decodeCsv,
  importCsv,
  MAX_CSV_BYTES,
  readCsvFile,
} from "./csvImportService";
import { csvIssueText } from "./csvMessages";

describe("CSV parse", () => {
  test("accepts BOM, reordered and case-insensitive headers, quoting, Unicode and repeated appearances", () => {
    let n = 0;
    const result = importCsv(
      '\uFEFF Title , ARTIST,version,album\r\n"Uno, dos","Grupo Ñ",Directo,2024\r\n"Una ""cita""\r\n二",東京,,007\r\n\r\n"Uno, dos","Grupo Ñ",Directo,2024',
      () => String(++n),
    );
    expect(result.issues).toEqual([]);
    expect(result.delimiter).toBe(",");
    expect(result.tracks).toEqual([
      {
        id: "1",
        title: "Uno, dos",
        artist: "Grupo Ñ",
        version: "Directo",
        album: "2024",
        source: "csv",
        sourceRow: 2,
      },
      {
        id: "2",
        title: 'Una "cita"\r\n二',
        artist: "東京",
        album: "007",
        source: "csv",
        sourceRow: 3,
      },
      {
        id: "3",
        title: "Uno, dos",
        artist: "Grupo Ñ",
        version: "Directo",
        album: "2024",
        source: "csv",
        sourceRow: 5,
      },
    ]);
  });

  test("detects semicolon and tab delimiters and title-only files; data stays text", () => {
    const semi = importCsv('artist;title\nA;"B; C"\n;001');
    expect(semi.delimiter).toBe(";");
    expect(semi.issues).toEqual([]);
    expect(semi.tracks.map((track) => track.title)).toEqual(["B; C", "001"]);
    const tab = importCsv('title\tartist\r\n"X\tY"\tA\r\nZ\t');
    expect(tab.delimiter).toBe("\t");
    expect(tab.issues).toEqual([]);
    expect(tab.tracks.map((track) => track.title)).toEqual(["X\tY", "Z"]);
    const onlyTitle = importCsv('title\n001\n"=1+1"\n"<img src=x>"');
    expect(onlyTitle.issues).toEqual([]);
    expect(onlyTitle.tracks.map((track) => track.title)).toEqual([
      "001",
      "=1+1",
      "<img src=x>",
    ]);
  });

  test("rejects unknown, duplicate, or absent headers instead of guessing mappings", () => {
    expect(importCsv("artist,album\nA,B").issues).toContainEqual({
      code: "missing-title-header",
    });
    expect(importCsv("title,unknown\nA,B").issues).toContainEqual({
      code: "unknown-header",
      column: 2,
    });
    expect(importCsv("title,TITLE\nA,B").issues).toContainEqual({
      code: "duplicate-header",
      column: 2,
    });
    expect(importCsv("title,__proto__\nA,B").tracks).toEqual([]);
    expect(importCsv("\nA,B").issues).toContainEqual({
      code: "missing-header",
    });
  });

  test("reports logical record numbers for invalid rows and preserves valid preview rows", () => {
    const result = importCsv(
      'title,artist\n"Primera\nparte",A\n,B\nC\nD,A,extra\nE,B',
    );
    expect(
      result.tracks.map((track) => [track.title, track.sourceRow]),
    ).toEqual([
      ["Primera\nparte", 2],
      ["E", 6],
    ]);
    expect(result.issues).toEqual([
      { code: "missing-title", row: 3 },
      { code: "column-count", row: 4 },
      { code: "column-count", row: 5 },
    ]);
    const emptyQuoted = importCsv('title\n""\n\nTema');
    expect(emptyQuoted.issues).toContainEqual({
      code: "missing-title",
      row: 2,
    });
    expect(emptyQuoted.tracks[0].sourceRow).toBe(4);
    expect(importCsv("title\tartist\n\t\n").issues).toContainEqual({
      code: "missing-title",
      row: 2,
    });
  });

  test("reports syntax errors and never previews damaged records", () => {
    const result = importCsv('title,artist\nTema,A\n"Sin cerrar,B');
    expect(result.issues).toContainEqual({ code: "syntax", row: 3 });
    expect(result.tracks.map((track) => track.title)).toEqual(["Tema"]);
  });

  test("rejects empty files, headers without data and unexpected NUL characters", () => {
    expect(importCsv(" \r\n").issues).toEqual([{ code: "empty" }]);
    expect(importCsv("title\n\n").issues).toEqual([{ code: "empty" }]);
    expect(importCsv("title\nA\u0000").issues).toEqual([{ code: "encoding" }]);
  });

  test("accepts 999 and 1000 records and rejects 1001 without truncation", () => {
    for (const count of [MAX_TRACKS - 1, MAX_TRACKS]) {
      const result = importCsv(
        "title\n" + Array(count).fill("Tema").join("\n"),
      );
      expect(result.tracks).toHaveLength(count);
      expect(new Set(result.tracks.map((track) => track.id)).size).toBe(count);
      expect(result.issues).toEqual([]);
    }
    const result = importCsv(
      "title\n" +
        Array(MAX_TRACKS + 1)
          .fill("Tema")
          .join("\n"),
    );
    expect(result).toEqual({ tracks: [], issues: [{ code: "too-many" }] });
  });
});

describe("file handling", () => {
  test("decodes UTF-8 BOM, UTF-16 LE/BE with BOM and rejects malformed bytes", () => {
    const raw = "title\nÑ";
    const utf8 = new Uint8Array([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode(raw),
    ]);
    const le = new Uint8Array([
      0xff,
      0xfe,
      ...[...raw].flatMap((char) => [char.charCodeAt(0), 0]),
    ]);
    const be = new Uint8Array([
      0xfe,
      0xff,
      ...[...raw].flatMap((char) => [0, char.charCodeAt(0)]),
    ]);
    expect(decodeCsv(utf8)).toBe(raw);
    expect(decodeCsv(le)).toBe(raw);
    expect(decodeCsv(be)).toBe(raw);
    expect(() => decodeCsv(new Uint8Array([0xc3, 0x28]))).toThrow();
  });

  test("checks file size before reading and accepts an exact 1 MB file", async () => {
    const tooLarge = new Blob(["x".repeat(MAX_CSV_BYTES + 1)]);
    const spy = vi.spyOn(tooLarge, "arrayBuffer");
    expect(await readCsvFile(tooLarge)).toEqual({
      tracks: [],
      issues: [{ code: "too-large" }],
    });
    expect(spy).not.toHaveBeenCalled();
    for (const size of [MAX_CSV_BYTES - 1, MAX_CSV_BYTES]) {
      const result = await readCsvFile(
        new Blob(["title\n" + "A".repeat(size - 6)]),
      );
      expect(result.issues).toEqual([]);
      expect(result.tracks[0].title).toHaveLength(size - 6);
    }
  });

  test("reports reading and decoding errors, and handles normal files", async () => {
    const broken = new Blob(["title\nA"]);
    vi.spyOn(broken, "arrayBuffer").mockRejectedValue(
      new Error("not readable"),
    );
    expect(await readCsvFile(broken)).toEqual({
      tracks: [],
      issues: [{ code: "read" }],
    });
    expect(await readCsvFile(new Blob([new Uint8Array([0xc3, 0x28])]))).toEqual(
      { tracks: [], issues: [{ code: "encoding" }] },
    );
    expect((await readCsvFile(new Blob(["title\nTema"]))).tracks[0].title).toBe(
      "Tema",
    );
  });

  test("each error code has a useful Spanish message", () => {
    const issues = [
      { code: "empty" },
      { code: "too-many" },
      { code: "too-large" },
      { code: "encoding" },
      { code: "read" },
      { code: "missing-header" },
      { code: "missing-title-header" },
      { code: "unknown-header", column: 2 },
      { code: "duplicate-header", column: 2 },
      { code: "missing-title", row: 2 },
      { code: "column-count", row: 2 },
      { code: "syntax", row: 2 },
    ] as const;
    for (const language of ["es", "en"] as const) {
      const t = createI18n(language).t;
      for (const issue of issues)
        expect(csvIssueText(issue, t).length).toBeGreaterThan(10);
    }
  });
});
