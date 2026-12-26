import type { PlaylistDraft } from "../domain/track";
import {
  applyTrackChange,
  type TrackChange,
} from "../features/editor/trackEditorService";
import type {
  ImportIssue,
  ImportResult,
} from "../features/importer/textImportService";

interface ImportRequest {
  result: ImportResult;
  draftId: string;
  csvId?: string;
}

export interface DraftState {
  text: string;
  importedText: string | null;
  importedCsvId: string | null;
  draft: PlaylistDraft | null;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  pending: ImportRequest | null;
}

export type DraftAction =
  | { type: "change"; text: string }
  | ({ type: "review" } & ImportRequest)
  | {
      type:
        | "confirm-replace"
        | "cancel-replace"
        | "back"
        | "resume"
        | "next"
        | "reset";
    }
  | { type: "edit"; change: TrackChange };

export const initialDraft: DraftState = {
  text: "",
  importedText: null,
  importedCsvId: null,
  draft: null,
  errors: [],
  warnings: [],
  pending: null,
};

function acceptImport(state: DraftState, request: ImportRequest): DraftState {
  return {
    ...state,
    errors: [],
    pending: null,
    importedText: request.csvId ? null : state.text,
    importedCsvId: request.csvId ?? null,
    warnings: request.result.issues.filter(
      (issue) => issue.severity === "warning",
    ),
    draft: {
      id: state.draft?.id ?? request.draftId,
      name: "",
      visibility: "private",
      tracks: request.result.tracks,
      currentStep: "review",
      revision: (state.draft?.revision ?? 0) + 1,
    },
  };
}

export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case "change":
      return { ...state, text: action.text, errors: [], pending: null };
    case "review": {
      const errors = action.result.issues.filter(
        (issue) => issue.severity === "error",
      );
      if (errors.length) return { ...state, errors, pending: null };
      if (state.draft) return { ...state, errors: [], pending: action };
      return acceptImport(state, action);
    }
    case "confirm-replace":
      return state.pending ? acceptImport(state, state.pending) : state;
    case "cancel-replace":
      return { ...state, pending: null };
    case "reset":
      return initialDraft;
    case "next": {
      if (!state.draft?.tracks.length) return state;
      const next =
        state.draft.currentStep === "review"
          ? "destination"
          : state.draft.currentStep === "destination"
            ? "finish"
            : null;
      return next
        ? { ...state, draft: { ...state.draft, currentStep: next } }
        : state;
    }
    case "back": {
      if (!state.draft) return state;
      const previous =
        state.draft.currentStep === "finish"
          ? "destination"
          : state.draft.currentStep === "destination"
            ? "review"
            : "import";
      return { ...state, draft: { ...state.draft, currentStep: previous } };
    }
    case "resume":
      return state.draft
        ? {
            ...state,
            pending: null,
            errors: [],
            draft: { ...state.draft, currentStep: "review" },
          }
        : state;
    case "edit": {
      if (!state.draft || state.draft.currentStep !== "review") return state;
      const tracks = applyTrackChange(state.draft.tracks, action.change);
      if (tracks === state.draft.tracks) return state;
      const change = action.change;
      const affected = new Set(
        state.draft.tracks
          .filter((track) =>
            change.type === "update"
              ? track.id === change.id
              : change.type === "remove" && change.ids.includes(track.id),
          )
          .map((track) => track.sourceRow),
      );
      return {
        ...state,
        warnings: state.warnings.filter(
          (issue) => !("row" in issue) || !affected.has(issue.row),
        ),
        draft: { ...state.draft, tracks, revision: state.draft.revision + 1 },
      };
    }
  }
}
