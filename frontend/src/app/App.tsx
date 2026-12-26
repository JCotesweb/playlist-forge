import { useEffect, useReducer } from "react";
import { TextImport } from "../features/importer/TextImport";
import { TrackReview } from "../features/importer/TrackReview";
import { importText } from "../features/importer/textImportService";
import { draftReducer, initialDraft } from "./draftReducer";

const steps = ["Importar", "Revisar", "Destino", "Finalizar"];

export function App() {
  const [state, dispatch] = useReducer(draftReducer, initialDraft);
  const reviewing = state.draft?.currentStep === "review";

  const hasInput = Boolean(state.text.trim() || state.draft?.tracks.length);
  useEffect(() => {
    if (!hasInput) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasInput]);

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
          onChange={(change) => dispatch({ type: "edit", change })}
        />
      ) : (
        <TextImport
          text={state.text}
          errors={state.errors}
          returning={state.draft !== null}
          replacing={state.pending !== null}
          onConfirmReplace={() => dispatch({ type: "confirm-replace" })}
          onCancelReplace={() => dispatch({ type: "cancel-replace" })}
          onResume={() => dispatch({ type: "resume" })}
          onChange={(text) => dispatch({ type: "change", text })}
          onReview={review}
        />
      )}
    </main>
  );
}
