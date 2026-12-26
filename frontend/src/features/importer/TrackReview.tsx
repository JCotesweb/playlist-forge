import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import type { PlaylistDraft } from "../../domain/track";
import { issueText } from "./importMessages";
import { TrackEditor } from "../editor/TrackEditor";
import type { TrackChange } from "../editor/trackEditorService";
import type { ImportIssue } from "./textImportService";

interface Props {
  draft: PlaylistDraft;
  warnings: ImportIssue[];
  onBack: () => void;
  onContinue: () => void;
  onChange: (change: TrackChange) => void;
}

/** Review shell shared by imports and the editor. */
export function TrackReview({
  draft,
  warnings,
  onBack,
  onChange,
  onContinue,
}: Props) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="panel" aria-labelledby="review-title">
      <h2 id="review-title" ref={heading} tabIndex={-1}>
        {t("review")}
      </h2>
      <p role="status">{t("reviewCount", { count: draft.tracks.length })}</p>
      {warnings.length > 0 && (
        <div className="notice">
          <strong>{t("reviewWarnings")}</strong>
          <ul>
            {warnings.map((issue, index) => (
              <li key={index}>{issueText(issue, t)}</li>
            ))}
          </ul>
        </div>
      )}
      <TrackEditor
        tracks={draft.tracks}
        onChange={onChange}
        onBack={onBack}
        onContinue={onContinue}
      />
    </section>
  );
}
