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
      <h2 id="csv-title">Importar CSV</h2>
      <p>
        Selecciona un archivo local. Admite coma, punto y coma o tabulación;
        hasta 1 MB y {MAX_TRACKS} canciones.
      </p>
      <p>
        Cabecera obligatoria: title. Opcionales: artist, album y version. Usa
        UTF-8 o UTF-16 con BOM.
      </p>
      <a
        className="template-link"
        href={`${import.meta.env.BASE_URL}plantilla.csv`}
        download="plantilla.csv"
      >
        Descargar plantilla CSV
      </a>

      <label htmlFor="csv-file">Archivo CSV</label>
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
            Previsualización
          </h3>
          <p className="file-name">{selection.name}</p>
          {selection.status === "loading" ? (
            <p role="status">Leyendo archivo…</p>
          ) : (
            result && (
              <>
                <p role="status">
                  {result.tracks.length}{" "}
                  {result.tracks.length === 1
                    ? "canción válida"
                    : "canciones válidas"}
                  .
                </p>
                {result.issues.length > 0 && (
                  <div role="alert" className="notice">
                    <strong>
                      No se importará ninguna fila hasta corregir el archivo.
                    </strong>
                    <ul>
                      {result.issues.map((issue, index) => (
                        <li key={index}>{csvIssueText(issue)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.tracks.length > 0 && (
                  <ol
                    className="csv-records"
                    aria-label="Canciones válidas del CSV"
                  >
                    {result.tracks.map((track) => (
                      <li key={track.id}>
                        <strong>{track.title}</strong>
                        <span>{track.artist ?? "Sin artista"}</span>
                        {track.album && <span>Álbum: {track.album}</span>}
                        {track.version && <span>Versión: {track.version}</span>}
                        <span>Registro {track.sourceRow}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )
          )}
          <div className="actions">
            <button type="button" disabled={replacing} onClick={onClear}>
              Quitar archivo
            </button>
            {returning && !replacing && (
              <button type="button" onClick={onResume}>
                Volver al borrador
              </button>
            )}
            <button
              type="button"
              ref={reviewRef}
              className="primary"
              disabled={!canImport || replacing}
              onClick={onReview}
            >
              Confirmar importación
            </button>
          </div>
        </div>
      )}
      {!selection && returning && (
        <div className="actions">
          <button type="button" onClick={onResume}>
            Volver al borrador
          </button>
        </div>
      )}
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
