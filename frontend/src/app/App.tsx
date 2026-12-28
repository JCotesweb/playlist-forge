import { Brand } from "./Brand";
import { HelpPanel } from "../features/help/HelpPanel";
import { PlaylistOutcome } from "../features/playlists/PlaylistOutcome";
import { MatchPanel } from "../features/matching/MatchPanel";
import type { SpotifyAuth, AuthView } from "../features/auth/spotifyAuth";
import type { PlaylistDraft } from "../domain/track";
import { AuthControls, AuthStatus } from "../features/auth/AuthControls";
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
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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

interface AuthProps {
  auth?: SpotifyAuth | null;
  restoredDraft?: PlaylistDraft;
  invalidCallback?: boolean;
}
const idleView: AuthView = { status: "idle" };
const noSubscribe = () => () => {};
const noSnapshot = () => idleView;
export function App({
  auth = null,
  restoredDraft,
  invalidCallback = false,
}: AuthProps = {}) {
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
        auth={auth}
        restoredDraft={restoredDraft}
        invalidCallback={invalidCallback}
      />
    </I18nextProvider>
  );
}

function PlaylistWorkflow({
  preferences,
  onPreferencesChange,
  auth,
  restoredDraft,
  invalidCallback,
}: {
  preferences: Preferences;
  onPreferencesChange: (value: Preferences) => void;
} & AuthProps) {
  const { t } = useTranslation();
  const [state, dispatch] = useReducer(draftReducer, restoredDraft, (draft) =>
    draft ? { ...initialDraft, draft } : initialDraft,
  );
  const authView = useSyncExternalStore(
    auth?.subscribe ?? noSubscribe,
    auth?.getSnapshot ?? noSnapshot,
  );
  const authBusy =
    authView.playlistBusy === true ||
    ["preparing", "redirecting", "checking"].includes(authView.status);
  const [method, setMethod] = useState<"text" | "csv">(
    restoredDraft?.tracks.some((track) => track.source === "csv")
      ? "csv"
      : "text",
  );
  const [csv, setCsv] = useState<CsvSelection | null>(null);
  const requestId = useRef<string | null>(null);
  const step = state.draft?.currentStep ?? "import";
  const activeStep = ["import", "review", "destination", "finish"].indexOf(
    step,
  );

  const hasInput = Boolean(
    state.text.trim() ||
    state.draft?.tracks.length ||
    csv ||
    authView.playlistBusy,
  );
  useEffect(() => {
    if (!hasInput) return;
    function warn(event: BeforeUnloadEvent) {
      if (auth?.getSnapshot().status === "redirecting") return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasInput, auth]);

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
        <Brand />
        <PreferenceControls
          preferences={preferences}
          onChange={onPreferencesChange}
        />
        <HelpPanel />
        {auth && <AuthStatus auth={auth} view={authView} />}
        {auth && <PlaylistOutcome auth={auth} view={authView} />}
        {!auth && invalidCallback && (
          <p role="alert">{t("authError_invalidReturn")}</p>
        )}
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
          authBusy={authBusy}
          spotifyControls={
            auth ? (
              <>
                <AuthControls auth={auth} view={authView} draft={state.draft} />
                {authView.status === "connected" && (
                  <MatchPanel
                    key={state.draft.id + ":" + state.draft.revision}
                    auth={auth}
                    view={authView}
                    tracks={state.draft.tracks}
                  />
                )}
              </>
            ) : undefined
          }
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
