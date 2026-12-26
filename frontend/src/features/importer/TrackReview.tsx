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
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="panel" aria-labelledby="review-title">
      <h2 id="review-title" ref={heading} tabIndex={-1}>
        Revisar lista
      </h2>
      <p role="status">
        {draft.tracks.length}{" "}
        {draft.tracks.length === 1
          ? "canción en la lista"
          : "canciones en la lista"}
        .
      </p>
      {warnings.length > 0 && (
        <div className="notice">
          <strong>Entradas que necesitan revisión</strong>
          <ul>
            {warnings.map((issue, index) => (
              <li key={index}>{issueText(issue)}</li>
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
