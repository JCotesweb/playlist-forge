import { useTranslation } from "react-i18next";
import { MAX_TRACKS } from "../../domain/track";
import type { ImportIssue } from "./textImportService";
import { useEffect, useRef } from "react";

import { Confirmation } from "../editor/Confirmation";
import { issueText } from "./importMessages";

interface Props {
  text: string;
  errors: ImportIssue[];
  returning: boolean;
  replacing: boolean;
  onConfirmReplace: () => void;
  onCancelReplace: () => void;
  onResume: () => void;
  onChange: (text: string) => void;
  onReview: () => void;
}

export function TextImport({
  text,
  errors,
  returning,
  replacing,
  onConfirmReplace,
  onCancelReplace,
  onResume,
  onChange,
  onReview,
}: Props) {
  const { t } = useTranslation();
  const reviewRef = useRef<HTMLButtonElement>(null);
  const wasReplacing = useRef(false);
  useEffect(() => {
    if (wasReplacing.current && !replacing) reviewRef.current?.focus();
    wasReplacing.current = replacing;
  }, [replacing]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (returning) inputRef.current?.focus();
  }, [returning]);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errors.length) errorRef.current?.focus();
  }, [errors]);

  return (
    <section className="panel" aria-labelledby="import-title">
      <h2 id="import-title">{t("importSongs")}</h2>
      <p>{t("importIntro")}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!replacing) onReview();
        }}
      >
        <label htmlFor="track-text">{t("songInput")}</label>
        <p id="track-help" className="help">
          {t("textHelp", { max: MAX_TRACKS })}
        </p>
        <textarea
          id="track-text"
          ref={inputRef}
          rows={9}
          disabled={replacing}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={
            errors.length ? "track-help import-errors" : "track-help"
          }
          aria-invalid={errors.length > 0}
          placeholder={t("placeholder")}
        />
        {errors.length > 0 && (
          <div
            className="notice"
            id="import-errors"
            role="alert"
            tabIndex={-1}
            ref={errorRef}
          >
            <strong>{t("reviewText")}</strong>
            <ul>
              {errors.map((issue, index) => (
                <li key={index}>{issueText(issue, t)}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="actions">
          {returning && !replacing && (
            <button type="button" onClick={onResume}>
              {t("resume")}
            </button>
          )}
          <button
            ref={reviewRef}
            type="submit"
            className="primary"
            disabled={replacing}
          >
            {t("review")}
          </button>
        </div>
      </form>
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
