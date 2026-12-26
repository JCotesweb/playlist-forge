import { useEffect, useRef, useState } from "react";
import { fieldsOf, type TrackFields } from "./trackEditorService";
import type { Track } from "../../domain/track";

interface Props {
  track?: Track;
  onSave: (fields: TrackFields) => void;
  onCancel: () => void;
}

const fieldLabels = {
  title: "Título",
  artist: "Artista (opcional)",
  album: "Álbum (opcional)",
  version: "Versión (opcional)",
} as const;

export function TrackForm({ track, onSave, onCancel }: Props) {
  const [fields, setFields] = useState(() => fieldsOf(track));
  const [error, setError] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <form
      className="editor-box"
      aria-labelledby="track-form-title"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!fields.title.trim()) {
          setError(true);
          titleRef.current?.focus();
          return;
        }
        onSave(fields);
      }}
    >
      <h3 id="track-form-title">
        {track ? "Editar canción" : "Añadir canción"}
      </h3>
      {(Object.keys(fieldLabels) as (keyof TrackFields)[]).map((field) => (
        <div key={field}>
          <label htmlFor={`edit-${field}`}>{fieldLabels[field]}</label>
          <input
            id={`edit-${field}`}
            ref={field === "title" ? titleRef : undefined}
            value={fields[field]}
            required={field === "title"}
            aria-invalid={field === "title" && error}
            aria-describedby={
              field === "title" && error ? "edit-error" : undefined
            }
            onChange={(event) => {
              setFields((previous) => ({
                ...previous,
                [field]: event.target.value,
              }));
              if (field === "title") setError(false);
            }}
          />
        </div>
      ))}
      {error && (
        <p id="edit-error" role="alert">
          Introduce el título de la canción.
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="primary">
          Guardar canción
        </button>
      </div>
    </form>
  );
}
