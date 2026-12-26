import { useEffect, useRef } from "react";
import type { PlaylistDraft } from "../../domain/track";
import { issueText } from "./importMessages";
import type { ImportIssue } from "./textImportService";

interface Props {
  draft: PlaylistDraft;
  warnings: ImportIssue[];
  onBack: () => void;
}

/** Read-only verification until the editor is implemented in stage 5.3. */
export function TrackReview({ draft, warnings, onBack }: Props) {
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
          ? "canción importada"
          : "canciones importadas"}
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
      <ol className="track-list">
        {draft.tracks.map((track) => (
          <li key={track.id}>
            <strong>{track.title}</strong>
            <span>{track.artist ?? "Sin artista"}</span>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" onClick={onBack}>
          Atrás
        </button>
      </div>
    </section>
  );
}
