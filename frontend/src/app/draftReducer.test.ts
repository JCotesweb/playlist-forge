import { expect, test } from "vitest";
import { draftReducer, initialDraft, type DraftState } from "./draftReducer";
import { importText } from "../features/importer/textImportService";
import { fieldsOf } from "../features/editor/trackEditorService";

function imported(text: string): DraftState {
  let index = 0;
  const state = draftReducer(initialDraft, { type: "change", text });
  return draftReducer(state, {
    type: "review",
    result: importText(text, () => String(++index)),
    draftId: "draft-1",
  });
}

test("ignores unavailable operations, changes only review drafts and protects invalid replacements", () => {
  const remove = {
    type: "edit",
    change: { type: "remove", ids: ["1"] },
  } as const;
  expect(draftReducer(initialDraft, { type: "back" })).toBe(initialDraft);
  expect(draftReducer(initialDraft, { type: "resume" })).toBe(initialDraft);
  expect(draftReducer(initialDraft, { type: "confirm-replace" })).toBe(
    initialDraft,
  );
  expect(
    draftReducer(initialDraft, {
      type: "edit",
      change: { type: "remove", ids: ["1"] },
    }),
  ).toBe(initialDraft);
  const review = imported("A - Tema");
  expect(
    draftReducer(review, {
      type: "edit",
      change: { type: "move", id: "1", direction: -1 },
    }),
  ).toBe(review);
  const back = draftReducer(review, { type: "back" });
  expect(
    draftReducer(back, { ...remove, change: { ...remove.change, ids: ["1"] } }),
  ).toBe(back);
  const invalid = draftReducer(
    draftReducer(back, { type: "change", text: "A -" }),
    { type: "review", result: importText("A -"), draftId: "unused" },
  );
  expect(invalid.errors).toHaveLength(1);
  expect(invalid.pending).toBeNull();
  expect(invalid.draft?.tracks).toEqual(review.draft?.tracks);
});

test("increases revision for real changes and invalidates only relevant import warnings", () => {
  const initial = imported("A - B - C\n- Otro\nSolo");
  expect(initial.warnings).toHaveLength(2);
  const moved = draftReducer(initial, {
    type: "edit",
    change: { type: "move", id: "1", direction: 1 },
  });
  expect(moved.warnings).toEqual(initial.warnings);
  expect(moved.draft?.revision).toBe(2);
  const updated = draftReducer(moved, {
    type: "edit",
    change: {
      type: "update",
      id: "1",
      fields: { ...fieldsOf(initial.draft?.tracks[0]), title: "B" },
    },
  });
  expect(updated.draft?.revision).toBe(3);
  expect(updated.warnings).toEqual([
    { code: "missing-artist", severity: "warning", row: 2 },
  ]);
  const deleted = draftReducer(updated, {
    type: "edit",
    change: { type: "remove", ids: ["2"] },
  });
  expect(deleted.draft?.revision).toBe(4);
  expect(deleted.warnings).toEqual([]);
  expect(initial.draft?.tracks).toHaveLength(3);
});

test("discarding pending replacement keeps draft, confirming replaces only the validated text", () => {
  const original = imported("A - Primer tema");
  const input = draftReducer(draftReducer(original, { type: "back" }), {
    type: "change",
    text: "B - Segundo",
  });
  const queued = draftReducer(input, {
    type: "review",
    result: importText(input.text),
    draftId: "unused",
  });
  expect(queued.pending).toBeTruthy();
  expect(queued.draft).toBe(input.draft);
  expect(draftReducer(queued, { type: "cancel-replace" }).draft).toBe(
    input.draft,
  );
  const changed = draftReducer(queued, { type: "change", text: "C - Tercero" });
  expect(changed.pending).toBeNull();
  expect(draftReducer(changed, { type: "confirm-replace" })).toBe(changed);
  const done = draftReducer(queued, { type: "confirm-replace" });
  expect(done.draft?.tracks[0].title).toBe("Segundo");
  expect(done.draft?.id).toBe("draft-1");
  expect(done.draft?.revision).toBe(2);
  expect(done.importedText).toBe(input.text);
});

test("public wizard advances only with songs, returns without losing edits, and resets", () => {
  expect(draftReducer(initialDraft, { type: "next" })).toBe(initialDraft);
  const review = imported("A - Tema");
  const destination = draftReducer(review, { type: "next" });
  expect(destination.draft?.currentStep).toBe("destination");
  const finish = draftReducer(destination, { type: "next" });
  expect(finish.draft?.currentStep).toBe("finish");
  expect(draftReducer(finish, { type: "next" })).toBe(finish);
  expect(
    draftReducer(finish, {
      type: "edit",
      change: { type: "remove", ids: ["1"] },
    }),
  ).toBe(finish);
  const back = draftReducer(draftReducer(finish, { type: "back" }), {
    type: "back",
  });
  expect(back.draft?.currentStep).toBe("review");
  expect(back.draft?.tracks).toBe(review.draft?.tracks);
  const empty = draftReducer(back, {
    type: "edit",
    change: { type: "remove", ids: ["1"] },
  });
  expect(draftReducer(empty, { type: "next" })).toBe(empty);
  expect(draftReducer(finish, { type: "reset" })).toBe(initialDraft);
});
