import { describe, expect, test } from "vitest";
import { MAX_TRACKS, type Track } from "../../domain/track";
import {
  applyTrackChange,
  fieldsOf,
  findDuplicateGroups,
} from "./trackEditorService";

function track(
  id: string,
  title = "Tema",
  artist = "Grupo",
  extra: Partial<Track> = {},
): Track {
  return {
    id,
    title,
    artist,
    source: "text",
    originalText: "Grupo - Tema",
    sourceRow: Number(id),
    ...extra,
  };
}

describe("track editor", () => {
  test("adds trimmed manual fields and rejects missing titles, duplicate ids and limit", () => {
    const initial = [track("1")];
    const fields = {
      title: " Tema 2 ",
      artist: " Grupo ",
      album: " ",
      version: " Vivo ",
    };
    const result = applyTrackChange(initial, { type: "add", id: "2", fields });
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual({
      id: "2",
      source: "manual",
      title: "Tema 2",
      artist: "Grupo",
      album: undefined,
      version: "Vivo",
    });
    expect(initial).toHaveLength(1);
    expect(applyTrackChange(initial, { type: "add", id: "1", fields })).toBe(
      initial,
    );
    expect(
      applyTrackChange(initial, {
        type: "add",
        id: "2",
        fields: { ...fields, title: " " },
      }),
    ).toBe(initial);
    const full = Array.from({ length: MAX_TRACKS }, (_, index) =>
      track(String(index)),
    );
    expect(applyTrackChange(full, { type: "add", id: "new", fields })).toBe(
      full,
    );
  });

  test("edits without changing identity, source or original row and rejects missing targets", () => {
    const initial = [track("1"), track("2")];
    const fields = {
      ...fieldsOf(initial[1]),
      title: " Nuevo ",
      artist: "",
      version: "Directo",
    };
    const result = applyTrackChange(initial, {
      type: "update",
      id: "2",
      fields,
    });
    expect(result[1]).toMatchObject({
      id: "2",
      source: "text",
      sourceRow: 2,
      originalText: "Grupo - Tema",
      title: "Nuevo",
      version: "Directo",
    });
    expect(result[1].artist).toBeUndefined();
    expect(initial[1].title).toBe("Tema");
    expect(result[0]).toBe(initial[0]);
    expect(
      applyTrackChange(initial, { type: "update", id: "missing", fields }),
    ).toBe(initial);
    expect(
      applyTrackChange(initial, {
        type: "update",
        id: "2",
        fields: { ...fields, title: "" },
      }),
    ).toBe(initial);
    expect(fieldsOf()).toEqual({
      title: "",
      artist: "",
      album: "",
      version: "",
    });
  });

  test("moves only the selected occurrence and respects boundaries", () => {
    const initial = [track("1"), track("2"), track("3")];
    const ids = (tracks: Track[]) => tracks.map((item) => item.id);
    expect(
      ids(applyTrackChange(initial, { type: "move", id: "2", direction: -1 })),
    ).toEqual(["2", "1", "3"]);
    expect(
      ids(applyTrackChange(initial, { type: "move", id: "2", direction: 1 })),
    ).toEqual(["1", "3", "2"]);
    expect(ids(initial)).toEqual(["1", "2", "3"]);
    expect(
      applyTrackChange(initial, { type: "move", id: "1", direction: -1 }),
    ).toBe(initial);
    expect(
      applyTrackChange(initial, { type: "move", id: "3", direction: 1 }),
    ).toBe(initial);
    expect(
      applyTrackChange(initial, { type: "move", id: "4", direction: 1 }),
    ).toBe(initial);
  });

  test("removes explicitly selected IDs, preserves order and supports clearing", () => {
    const initial = [track("1"), track("2"), track("3")];
    expect(
      applyTrackChange(initial, {
        type: "remove",
        ids: ["2", "unknown", "2"],
      }).map((item) => item.id),
    ).toEqual(["1", "3"]);
    expect(
      applyTrackChange(initial, { type: "remove", ids: ["unknown"] }),
    ).toBe(initial);
    expect(
      applyTrackChange(initial, { type: "remove", ids: ["1", "2", "3"] }),
    ).toEqual([]);
  });
});

describe("duplicate groups", () => {
  test("detects normalized case, spaces and Unicode while preserving original order and data", () => {
    const original = [
      track("1", "  Canción  A ", " GRUPO "),
      track("2", "Otro"),
      track("3", "Cancio\u0301n A", "grupo"),
      track("4", "Otro"),
      track("5", "canción a", "Grupo"),
    ];
    expect(
      findDuplicateGroups(original).map((group) =>
        group.tracks.map((item) => item.id),
      ),
    ).toEqual([
      ["1", "3", "5"],
      ["2", "4"],
    ]);
    expect(original[0].title).toBe("  Canción  A ");
  });

  test("does not merge different artists, versions, albums, accents or punctuation", () => {
    const original = [
      track("1"),
      track("2", "Tema", "Otro grupo"),
      track("3", "Tema", "Grupo", { version: "Directo" }),
      track("4", "Tema", "Grupo", { album: "Disco" }),
      track("5", "Téma"),
      track("6", "Tema!"),
    ];
    expect(findDuplicateGroups(original)).toEqual([]);
    expect(findDuplicateGroups([])).toEqual([]);
  });

  test("flags two title-only occurrences as potential duplicates", () => {
    const a = track("1", "Tema", "", { artist: undefined });
    const b = track("2", " tema ", "");
    expect(findDuplicateGroups([a, b])[0].tracks).toEqual([a, b]);
  });
});
