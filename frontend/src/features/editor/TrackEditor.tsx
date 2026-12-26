import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAX_TRACKS, type Track } from "../../domain/track";
import { findDuplicateGroups, type TrackChange } from "./trackEditorService";
import { TrackForm } from "./TrackForm";
import { Confirmation } from "./Confirmation";
import { DuplicateReview } from "./DuplicateReview";

type Mode =
  | { kind: "idle" | "add" | "clear" | "duplicates" }
  | { kind: "edit" | "remove"; id: string };

interface Props {
  tracks: Track[];
  onChange: (change: TrackChange) => void;
  onBack: () => void;
  onContinue: () => void;
}

export function TrackEditor({ tracks, onChange, onBack, onContinue }: Props) {
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [announcement, setAnnouncement] = useState("");
  const opener = useRef<string | null>(null);
  const fallback = useRef<HTMLHeadingElement>(null);
  const restoreFocus = useRef(false);
  const duplicates = useMemo(() => findDuplicateGroups(tracks), [tracks]);

  useLayoutEffect(() => {
    if (mode.kind === "idle" && restoreFocus.current) {
      restoreFocus.current = false;
      const button = opener.current
        ? document.getElementById(opener.current)
        : null;
      if (button instanceof HTMLButtonElement && !button.disabled)
        button.focus();
      else fallback.current?.focus();
    }
  }, [mode]);

  function open(next: Mode, button: HTMLButtonElement) {
    opener.current = button.id;
    setMode(next);
  }
  function close() {
    restoreFocus.current = true;
    setMode({ kind: "idle" });
  }
  function apply(change: TrackChange, message: string) {
    onChange(change);
    setAnnouncement(message);
    close();
  }

  if (mode.kind === "add" || mode.kind === "edit") {
    const track =
      mode.kind === "edit"
        ? tracks.find((item) => item.id === mode.id)
        : undefined;
    return (
      <TrackForm
        track={track}
        onCancel={close}
        onSave={(fields) =>
          apply(
            track
              ? { type: "update", id: track.id, fields }
              : { type: "add", id: crypto.randomUUID(), fields },
            track ? "Canción actualizada." : "Canción añadida.",
          )
        }
      />
    );
  }
  if (mode.kind === "remove") {
    const track = tracks.find((item) => item.id === mode.id);
    return (
      <Confirmation
        title="¿Eliminar canción?"
        actionLabel="Eliminar canción"
        onCancel={close}
        onConfirm={() =>
          apply({ type: "remove", ids: [mode.id] }, "Canción eliminada.")
        }
      >
        Se eliminará {track?.title ?? "la canción seleccionada"}.
      </Confirmation>
    );
  }
  if (mode.kind === "clear") {
    return (
      <Confirmation
        title="¿Vaciar la lista?"
        actionLabel="Vaciar lista"
        onCancel={close}
        onConfirm={() =>
          apply(
            { type: "remove", ids: tracks.map((track) => track.id) },
            "Lista vacía.",
          )
        }
      >
        Se eliminarán todas las canciones del borrador.
      </Confirmation>
    );
  }
  if (mode.kind === "duplicates") {
    return (
      <DuplicateReview
        groups={duplicates}
        positions={new Map(tracks.map((track, index) => [track.id, index + 1]))}
        onCancel={close}
        onRemove={(ids) =>
          apply({ type: "remove", ids }, "Duplicados seleccionados eliminados.")
        }
      />
    );
  }

  return (
    <>
      <h3 ref={fallback} tabIndex={-1}>
        Canciones de la lista
      </h3>
      <div className="editor-toolbar">
        <button
          id="editor-add"
          type="button"
          className="primary"
          disabled={tracks.length >= MAX_TRACKS}
          onClick={(event) => open({ kind: "add" }, event.currentTarget)}
        >
          Añadir canción
        </button>
        <button
          id="editor-duplicates"
          type="button"
          disabled={!duplicates.length}
          onClick={(event) => open({ kind: "duplicates" }, event.currentTarget)}
        >
          Revisar duplicados ({duplicates.length})
        </button>
        <button
          id="editor-clear"
          type="button"
          disabled={!tracks.length}
          onClick={(event) => open({ kind: "clear" }, event.currentTarget)}
        >
          Vaciar lista
        </button>
      </div>
      {tracks.length >= MAX_TRACKS && (
        <p>Has alcanzado el límite de {MAX_TRACKS} canciones.</p>
      )}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {tracks.length === 0 && (
        <p>
          No hay canciones. Añade una canción o vuelve a importar una lista.
        </p>
      )}
      <ol className="track-list" aria-label="Canciones de la lista">
        {tracks.map((track, index) => (
          <li key={track.id}>
            <div className="track-detail">
              <strong>{track.title}</strong>
              <span>{track.artist ?? "Sin artista"}</span>
              {track.album && <span>Álbum: {track.album}</span>}
              {track.version && <span>Versión: {track.version}</span>}
            </div>
            <div className="track-controls">
              <button
                type="button"
                aria-label={`Subir canción ${index + 1}: ${track.title}`}
                aria-disabled={index === 0}
                onClick={() => {
                  if (index > 0) {
                    onChange({ type: "move", id: track.id, direction: -1 });
                    setAnnouncement(`Canción movida a la posición ${index}.`);
                  }
                }}
              >
                Subir
              </button>
              <button
                type="button"
                aria-label={`Bajar canción ${index + 1}: ${track.title}`}
                aria-disabled={index === tracks.length - 1}
                onClick={() => {
                  if (index < tracks.length - 1) {
                    onChange({ type: "move", id: track.id, direction: 1 });
                    setAnnouncement(
                      `Canción movida a la posición ${index + 2}.`,
                    );
                  }
                }}
              >
                Bajar
              </button>
              <button
                id={`edit-track-${track.id}`}
                type="button"
                aria-label={`Editar canción ${index + 1}: ${track.title}`}
                onClick={(event) =>
                  open({ kind: "edit", id: track.id }, event.currentTarget)
                }
              >
                Editar
              </button>
              <button
                id={`remove-track-${track.id}`}
                type="button"
                aria-label={`Eliminar canción ${index + 1}: ${track.title}`}
                onClick={(event) =>
                  open({ kind: "remove", id: track.id }, event.currentTarget)
                }
              >
                Eliminar
              </button>
            </div>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" onClick={onBack}>
          Atrás
        </button>
        <button
          type="button"
          className="primary"
          disabled={!tracks.length}
          onClick={onContinue}
        >
          Continuar
        </button>
      </div>
    </>
  );
}
