import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { MAX_TRACKS } from "../../domain/track";
import { csvIssueText } from "./csvMessages";
import type { CsvImportResult } from "./csvImportService";
import { Confirmation } from "../editor/Confirmation";

export type CsvSelection =
  | { id: string; name: string; status: "loading" }
  | { id: string; name: string; status: "ready"; result: CsvImportResult };

interface Props {
  selection: CsvSelection | null;
  returning: boolean;
  replacing: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
  onReview: () => void;
  onResume: () => void;
  onConfirmReplace: () => void;
  onCancelReplace: () => void;
}

export function CsvImport({
  selection,
  returning,
  replacing,
  onSelect,
  onClear,
  onReview,
  onResume,
  onConfirmReplace,
  onCancelReplace,
}: Props) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const wasReplacing = useRef(false);

  useEffect(() => {
    if (returning) fileRef.current?.focus();
  }, [returning]);
  useEffect(() => {
    if (selection?.status === "ready") titleRef.current?.focus();
  }, [selection]);
  useEffect(() => {
    if (wasReplacing.current && !replacing) reviewRef.current?.focus();
    wasReplacing.current = replacing;
  }, [replacing]);

  const result = selection?.status === "ready" ? selection.result : null;
  const canImport =
    result !== null && result.tracks.length > 0 && result.issues.length === 0;
  return (
    <section className="panel" aria-labelledby="csv-title">
      <h2 id="csv-title">{t("importCsv")}</h2>
      <p>{t("csvHelp", { max: MAX_TRACKS })}</p>
      <p>{t("csvHeaders")}</p>
      <a
        className="template-link"
        href={`${import.meta.env.BASE_URL}plantilla.csv`}
        download="plantilla.csv"
      >
        {t("template")}
      </a>

      <label htmlFor="csv-file">{t("csvFile")}</label>
      <input
        id="csv-file"
        type="file"
        accept=".csv,.tsv,text/csv,text/tab-separated-values"
        ref={fileRef}
        disabled={replacing}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) onSelect(file);
          event.currentTarget.value = "";
        }}
      />
      {selection && (
        <div className="csv-preview">
          <h3 ref={titleRef} tabIndex={-1}>
            {t("preview")}
          </h3>
          <p className="file-name">{selection.name}</p>
          {selection.status === "loading" ? (
            <p role="status">{t("reading")}</p>
          ) : (
            result && (
              <>
                <p role="status">
                  {t("validCount", { count: result.tracks.length })}
                </p>
                {result.issues.length > 0 && (
                  <div role="alert" className="notice">
                    <strong>{t("csvBlocked")}</strong>
                    <ul>
                      {result.issues.map((issue, index) => (
                        <li key={index}>{csvIssueText(issue, t)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.tracks.length > 0 && (
                  <ol className="csv-records" aria-label={t("csvValid")}>
                    {result.tracks.map((track) => (
                      <li key={track.id}>
                        <strong>{track.title}</strong>
                        <span>{track.artist ?? t("noArtist")}</span>
                        {track.album && (
                          <span>{t("album", { value: track.album })}</span>
                        )}
                        {track.version && (
                          <span>{t("version", { value: track.version })}</span>
                        )}
                        <span>{t("record", { row: track.sourceRow })}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )
          )}
          <div className="actions">
            <button type="button" disabled={replacing} onClick={onClear}>
              {t("removeFile")}
            </button>
            {returning && !replacing && (
              <button type="button" onClick={onResume}>
                {t("resume")}
              </button>
            )}
            <button
              type="button"
              ref={reviewRef}
              className="primary"
              disabled={!canImport || replacing}
              onClick={onReview}
            >
              {t("confirmImport")}
            </button>
          </div>
        </div>
      )}
      {!selection && returning && (
        <div className="actions">
          <button type="button" onClick={onResume}>
            {t("resume")}
          </button>
        </div>
      )}
      {replacing && (
        <Confirmation
          title={t("replaceTitle")}
          actionLabel={t("replace")}
          onCancel={onCancelReplace}
          onConfirm={onConfirmReplace}
        >
          {t("replaceBody")}
        </Confirmation>
      )}
    </section>
  );
}
