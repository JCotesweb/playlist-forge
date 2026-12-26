import { I18nextProvider, useTranslation } from "react-i18next";
import { createI18n } from "../i18n/createI18n";
import { PreferenceControls } from "../features/preferences/PreferenceControls";
import {
  browserLanguages,
  readPreferences,
  resolveLanguage,
  savePreferences,
  type Preferences,
} from "../features/preferences/preferencesService";
import { useEffect, useReducer, useRef, useState } from "react";
import { TextImport } from "../features/importer/TextImport";
import { CsvImport, type CsvSelection } from "../features/importer/CsvImport";
import { readCsvFile } from "../features/importer/csvImportService";
import { TrackReview } from "../features/importer/TrackReview";
import { importText } from "../features/importer/textImportService";
import { Destination } from "../features/exporter/Destination";
import { ExportPanel } from "../features/exporter/ExportPanel";
import { draftReducer, initialDraft } from "./draftReducer";

const steps = [
  "stepImport",
  "stepReview",
  "stepDestination",
  "stepFinish",
] as const;

export function App() {
  const [preferences, setPreferences] = useState(readPreferences);
  const [i18n] = useState(() =>
    createI18n(resolveLanguage(preferences.language, browserLanguages())),
  );

  useEffect(() => {
    function applyLanguage() {
      const language = resolveLanguage(
        preferences.language,
        browserLanguages(),
      );
      document.documentElement.lang = language;
      void i18n.changeLanguage(language);
    }
    applyLanguage();
    if (preferences.language !== "auto") return;
    window.addEventListener("languagechange", applyLanguage);
    return () => window.removeEventListener("languagechange", applyLanguage);
  }, [i18n, preferences.language]);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
  }, [preferences.theme]);

  function updatePreferences(value: Preferences) {
    setPreferences(value);
    savePreferences(value);
  }

  return (
    <I18nextProvider i18n={i18n}>
      <PlaylistWorkflow
        preferences={preferences}
        onPreferencesChange={updatePreferences}
      />
    </I18nextProvider>
  );
}

function PlaylistWorkflow({
  preferences,
  onPreferencesChange,
}: {
  preferences: Preferences;
  onPreferencesChange: (value: Preferences) => void;
}) {
  const { t } = useTranslation();
  const [state, dispatch] = useReducer(draftReducer, initialDraft);
  const [method, setMethod] = useState<"text" | "csv">("text");
  const [csv, setCsv] = useState<CsvSelection | null>(null);
  const requestId = useRef<string | null>(null);
  const step = state.draft?.currentStep ?? "import";
  const activeStep = ["import", "review", "destination", "finish"].indexOf(
    step,
  );

  const hasInput = Boolean(
    state.text.trim() || state.draft?.tracks.length || csv,
  );
  useEffect(() => {
    if (!hasInput) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasInput]);

  function reviewText() {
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

  async function selectCsv(file: File) {
    const id = crypto.randomUUID();
    requestId.current = id;
    setCsv({ id, name: file.name, status: "loading" });
    const result = await readCsvFile(file);
    // A superseded or removed selection must never replace a newer preview.
    if (requestId.current === id)
      setCsv({ id, name: file.name, status: "ready", result });
  }

  function clearCsv() {
    requestId.current = null;
    setCsv(null);
  }

  function reviewCsv() {
    if (
      !csv ||
      csv.status !== "ready" ||
      csv.result.issues.length ||
      !csv.result.tracks.length
    )
      return;
    if (state.draft && state.importedCsvId === csv.id) {
      dispatch({ type: "resume" });
      return;
    }
    dispatch({
      type: "review",
      result: { tracks: csv.result.tracks, issues: [] },
      draftId: crypto.randomUUID(),
      csvId: csv.id,
    });
  }

  const commonProps = {
    returning: state.draft !== null,
    replacing: state.pending !== null,
    onConfirmReplace: () => dispatch({ type: "confirm-replace" }),
    onCancelReplace: () => dispatch({ type: "cancel-replace" }),
    onResume: () => dispatch({ type: "resume" }),
  };

  return (
    <main className="shell">
      <header className="app-header">
        <h1>Playlist Forge</h1>
        <PreferenceControls
          preferences={preferences}
          onChange={onPreferencesChange}
        />
      </header>
      <nav aria-label={t("progress")}>
        <ol className="steps">
          {steps.map((step, index) => (
            <li
              key={t(step)}
              aria-current={index === activeStep ? "step" : undefined}
            >
              {t(step)}
            </li>
          ))}
        </ol>
      </nav>
      {step === "review" && state.draft ? (
        <TrackReview
          draft={state.draft}
          warnings={state.warnings}
          onBack={() => dispatch({ type: "back" })}
          onChange={(change) => dispatch({ type: "edit", change })}
          onContinue={() => dispatch({ type: "next" })}
        />
      ) : step === "destination" && state.draft ? (
        <Destination
          count={state.draft.tracks.length}
          onBack={() => dispatch({ type: "back" })}
          onExport={() => dispatch({ type: "next" })}
        />
      ) : step === "finish" && state.draft ? (
        <ExportPanel
          tracks={state.draft.tracks}
          onBack={() => dispatch({ type: "back" })}
          onNew={() => {
            clearCsv();
            setMethod("text");
            dispatch({ type: "reset" });
          }}
        />
      ) : (
        <>
          <div className="import-methods" role="group" aria-label={t("method")}>
            <button
              type="button"
              aria-pressed={method === "text"}
              disabled={state.pending !== null}
              onClick={() => setMethod("text")}
            >
              {t("text")}
            </button>
            <button
              type="button"
              aria-pressed={method === "csv"}
              disabled={state.pending !== null}
              onClick={() => setMethod("csv")}
            >
              CSV
            </button>
          </div>
          {method === "text" ? (
            <TextImport
              {...commonProps}
              text={state.text}
              errors={state.errors}
              onChange={(text) => dispatch({ type: "change", text })}
              onReview={reviewText}
            />
          ) : (
            <CsvImport
              {...commonProps}
              selection={csv}
              onSelect={(file) => {
                void selectCsv(file);
              }}
              onClear={clearCsv}
              onReview={reviewCsv}
            />
          )}
        </>
      )}
    </main>
  );
}
