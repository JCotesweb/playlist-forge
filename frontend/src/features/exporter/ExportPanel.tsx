import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import type { Track } from "../../domain/track";
import { Confirmation } from "../editor/Confirmation";
import {
  exportText,
  makeExportFile,
  spotifySearchUrl,
  type ExportFormat,
} from "./exportService";
import { requestDownload, writeClipboard } from "./browserExport";

interface Props {
  tracks: Track[];
  onBack: () => void;
  onNew: () => void;
}

type Feedback = {
  kind: "success" | "download" | "error" | "clipboard-error";
  format?: string;
};

export function ExportPanel({ tracks, onBack, onNew }: Props) {
  const { t } = useTranslation();
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingNew, setConfirmingNew] = useState(false);
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const wasConfirming = useRef(false);
  const newButton = useRef<HTMLButtonElement>(null);
  const fallbackText = useRef<HTMLTextAreaElement>(null);
  const text = exportText(tracks);
  const empty = !tracks.length;
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (wasConfirming.current && !confirmingNew) newButton.current?.focus();
    wasConfirming.current = confirmingNew;
  }, [confirmingNew]);
  useEffect(() => {
    if (feedback?.kind === "clipboard-error") {
      fallbackText.current?.focus();
      fallbackText.current?.select();
    }
  }, [feedback]);

  function download(format: ExportFormat) {
    if (empty || inFlight.current) return;
    try {
      requestDownload(makeExportFile(tracks, format));
      setFeedback({
        kind: "download",
        format: format.toUpperCase(),
      });
    } catch {
      setFeedback({
        kind: "error",
      });
    }
  }

  async function copy() {
    if (empty || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await writeClipboard(text);
      setFeedback({
        kind: "success",
      });
    } catch {
      setFeedback({
        kind: "clipboard-error",
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="export-title">
      <h2 id="export-title" ref={heading} tabIndex={-1}>
        {t("export")}
      </h2>
      <p>{t("exportCount", { count: tracks.length })}</p>
      <p>{t("exportNotice")}</p>
      <div className="export-options">
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => download("csv")}
          className="primary"
        >
          {t("downloadCsv")}
        </button>
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => download("txt")}
        >
          {t("downloadTxt")}
        </button>
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => {
            void copy();
          }}
        >
          {t("copyList")}
        </button>
      </div>
      {busy && <p role="status">{t("copyBusy")}</p>}
      {feedback && (
        <div
          className="notice"
          role={
            feedback.kind === "error" || feedback.kind === "clipboard-error"
              ? "alert"
              : "status"
          }
        >
          <p>
            {t(
              (
                {
                  download: "downloadRequested",
                  error: "downloadError",
                  success: "copySuccess",
                  "clipboard-error": "copyError",
                } as const
              )[feedback.kind],
              { format: feedback.format },
            )}
          </p>
          {feedback.kind === "clipboard-error" && (
            <>
              <label htmlFor="copy-fallback">{t("listText")}</label>
              <textarea
                id="copy-fallback"
                rows={6}
                readOnly
                value={text}
                ref={fallbackText}
              />
            </>
          )}
        </div>
      )}
      <p className="help">{t("formulaWarning")}</p>
      {tracks.length > 0 && (
        <details className="manual-search">
          <summary>{t("manualSearch")}</summary>
          <p>{t("searchPrivacy")}</p>
          <ol className="csv-records">
            {tracks.map((track, index) => {
              const url = spotifySearchUrl(track);
              return (
                <li key={track.id}>
                  <strong>{track.title}</strong>
                  <span>{track.artist ?? t("noArtist")}</span>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="template-link"
                      aria-label={t("searchAria", {
                        index: index + 1,
                        title: track.title,
                      })}
                    >
                      {t("searchLink")}
                    </a>
                  ) : (
                    <span>{t("invalidSearch")}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      )}
      <div className="actions">
        <button type="button" disabled={busy || confirmingNew} onClick={onBack}>
          {t("back")}
        </button>
        <button
          type="button"
          ref={newButton}
          disabled={busy || confirmingNew}
          onClick={() => setConfirmingNew(true)}
        >
          {t("newList")}
        </button>
      </div>
      {confirmingNew && (
        <Confirmation
          title={t("newTitle")}
          actionLabel={t("newConfirm")}
          onCancel={() => {
            setConfirmingNew(false);
          }}
          onConfirm={onNew}
        >
          {t("newBody")}
        </Confirmation>
      )}
    </section>
  );
}
