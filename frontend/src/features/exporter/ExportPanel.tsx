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
  message: string;
};

export function ExportPanel({ tracks, onBack, onNew }: Props) {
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
        message: `Descarga ${format.toUpperCase()} solicitada. Comprueba el archivo en tu dispositivo.`,
      });
    } catch {
      setFeedback({
        kind: "error",
        message:
          "No se pudo iniciar la descarga. Vuelve a intentarlo o copia la lista.",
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
        message: "Lista copiada al portapapeles.",
      });
    } catch {
      setFeedback({
        kind: "clipboard-error",
        message:
          "El navegador no ha permitido copiar automáticamente. Selecciona y copia el texto manualmente.",
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="export-title">
      <h2 id="export-title" ref={heading} tabIndex={-1}>
        Exportar lista
      </h2>
      <p>
        {tracks.length}{" "}
        {tracks.length === 1 ? "canción lista" : "canciones listas"} para
        exportar.
      </p>
      <p>
        No se creará ninguna playlist en Spotify. El CSV conserva los campos de
        la lista; TXT y copiar usan artista y título.
      </p>
      <div className="export-options">
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => download("csv")}
          className="primary"
        >
          Descargar CSV
        </button>
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => download("txt")}
        >
          Descargar TXT
        </button>
        <button
          type="button"
          disabled={empty || busy || confirmingNew}
          onClick={() => {
            void copy();
          }}
        >
          Copiar lista
        </button>
      </div>
      {busy && <p role="status">Copiando lista…</p>}
      {feedback && (
        <div
          className="notice"
          role={
            feedback.kind === "error" || feedback.kind === "clipboard-error"
              ? "alert"
              : "status"
          }
        >
          <p>{feedback.message}</p>
          {feedback.kind === "clipboard-error" && (
            <>
              <label htmlFor="copy-fallback">Texto de la lista</label>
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
      <p className="help">
        El CSV añade un apóstrofo a los campos que podrían interpretarse como
        fórmulas. Si lo abres en una hoja de cálculo, no habilites fórmulas: la
        protección puede perderse al volver a guardar el archivo.
      </p>
      {tracks.length > 0 && (
        <details className="manual-search">
          <summary>Buscar canciones manualmente en Spotify</summary>
          <p>
            Solo al abrir cada enlace se enviará su consulta a Spotify. No se
            realizan búsquedas automáticas.
          </p>
          <ol className="csv-records">
            {tracks.map((track, index) => {
              const url = spotifySearchUrl(track);
              return (
                <li key={track.id}>
                  <strong>{track.title}</strong>
                  <span>{track.artist ?? "Sin artista"}</span>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="template-link"
                      aria-label={`Buscar en Spotify (nueva pestaña): canción ${index + 1}, ${track.title}`}
                    >
                      Buscar en Spotify (nueva pestaña)
                    </a>
                  ) : (
                    <span>Consulta demasiado larga o no válida.</span>
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      )}
      <div className="actions">
        <button type="button" disabled={busy || confirmingNew} onClick={onBack}>
          Atrás
        </button>
        <button
          type="button"
          ref={newButton}
          disabled={busy || confirmingNew}
          onClick={() => setConfirmingNew(true)}
        >
          Crear otra lista
        </button>
      </div>
      {confirmingNew && (
        <Confirmation
          title="¿Crear otra lista?"
          actionLabel="Confirmar nueva lista"
          onCancel={() => {
            setConfirmingNew(false);
          }}
          onConfirm={onNew}
        >
          Se borrará el borrador y los datos de importación de esta sesión.
          Comprueba antes que has guardado o copiado la lista.
        </Confirmation>
      )}
    </section>
  );
}
