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
      <h2 id="import-title">Importar canciones</h2>
      <p>
        Prepara tu lista sin conectar Spotify. Los datos se procesan en tu
        navegador.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!replacing) onReview();
        }}
      >
        <label htmlFor="track-text">Lista de canciones</label>
        <p id="track-help" className="help">
          Una canción por línea. Usa Artista - Título, o solo el título. Máximo{" "}
          {MAX_TRACKS} canciones.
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
          placeholder={
            "Artista A - Canción A\nArtista B - Canción B\nCanción sin artista"
          }
        />
        {errors.length > 0 && (
          <div
            className="notice"
            id="import-errors"
            role="alert"
            tabIndex={-1}
            ref={errorRef}
          >
            <strong>Revisa el texto antes de continuar:</strong>
            <ul>
              {errors.map((issue, index) => (
                <li key={index}>{issueText(issue)}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="actions">
          {returning && !replacing && (
            <button type="button" onClick={onResume}>
              Volver al borrador
            </button>
          )}
          <button
            ref={reviewRef}
            type="submit"
            className="primary"
            disabled={replacing}
          >
            Revisar lista
          </button>
        </div>
      </form>
      {replacing && (
        <Confirmation
          title="¿Reemplazar el borrador?"
          actionLabel="Reemplazar lista"
          onCancel={onCancelReplace}
          onConfirm={onConfirmReplace}
        >
          La nueva importación sustituirá la lista actual, incluidas las
          ediciones realizadas.
        </Confirmation>
      )}
    </section>
  );
}
