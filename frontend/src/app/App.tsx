import { useReducer } from "react";
import type { PlaylistDraft } from "../domain/track";
import { TextImport } from "../features/importer/TextImport";
import { TrackReview } from "../features/importer/TrackReview";
import {
  importText,
  type ImportIssue,
  type ImportResult,
} from "../features/importer/textImportService";

interface State {
  text: string;
  importedText: string | null;
  draft: PlaylistDraft | null;
  errors: ImportIssue[];
  warnings: ImportIssue[];
}

type Action =
  | { type: "change"; text: string }
  | { type: "review"; result: ImportResult; draftId: string }
  | { type: "back" }
  | { type: "resume" };

const initial: State = {
  text: "",
  importedText: null,
  draft: null,
  errors: [],
  warnings: [],
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "change":
      return { ...state, text: action.text, errors: [] };
    case "review": {
      const errors = action.result.issues.filter(
        (issue) => issue.severity === "error",
      );
      if (errors.length) return { ...state, errors };
      return {
        ...state,
        errors: [],
        importedText: state.text,
        warnings: action.result.issues.filter(
          (issue) => issue.severity === "warning",
        ),
        draft: {
          id: state.draft?.id ?? action.draftId,
          name: "",
          visibility: "private",
          tracks: action.result.tracks,
          currentStep: "review",
          revision: (state.draft?.revision ?? 0) + 1,
        },
      };
    }
    case "back":
      return state.draft
        ? { ...state, draft: { ...state.draft, currentStep: "import" } }
        : state;
    case "resume":
      return state.draft
        ? {
            ...state,
            errors: [],
            draft: { ...state.draft, currentStep: "review" },
          }
        : state;
  }
}

const steps = ["Importar", "Revisar", "Destino", "Finalizar"];

export function App() {
  const [state, dispatch] = useReducer(reducer, initial);
  const reviewing = state.draft?.currentStep === "review";

  function review() {
    if (state.draft && state.importedText === state.text) {
      dispatch({ type: "resume" });
      return;
    }
    dispatch({
      type: "review",
      result: importText(state.text),
      draftId: crypto.randomUUID(),
    });
  }

  return (
    <main className="shell">
      <header className="app-header">
        <h1>Playlist Forge</h1>
      </header>
      <nav aria-label="Progreso de la lista">
        <ol className="steps">
          {steps.map((step, index) => (
            <li
              key={step}
              aria-current={index === (reviewing ? 1 : 0) ? "step" : undefined}
            >
              {step}
            </li>
          ))}
        </ol>
      </nav>
      {reviewing && state.draft ? (
        <TrackReview
          draft={state.draft}
          warnings={state.warnings}
          onBack={() => dispatch({ type: "back" })}
        />
      ) : (
        <TextImport
          text={state.text}
          errors={state.errors}
          returning={state.draft !== null}
          onChange={(text) => dispatch({ type: "change", text })}
          onReview={review}
        />
      )}
    </main>
  );
}
