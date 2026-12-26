import { useEffect, useRef, useState } from "react";
import type { DuplicateGroup } from "./trackEditorService";
import { Confirmation } from "./Confirmation";

interface Props {
  groups: DuplicateGroup[];
  positions: Map<string, number>;
  onCancel: () => void;
  onRemove: (ids: string[]) => void;
}

export function DuplicateReview({
  groups,
  positions,
  onCancel,
  onRemove,
}: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!confirming) title.current?.focus();
  }, [confirming]);

  if (confirming)
    return (
      <Confirmation
        title="¿Eliminar las canciones seleccionadas?"
        actionLabel="Eliminar seleccionadas"
        onCancel={() => setConfirming(false)}
        onConfirm={() => onRemove(selected)}
      >
        Se eliminarán {selected.length}{" "}
        {selected.length === 1 ? "canción" : "canciones"}. Las demás conservarán
        su orden.
      </Confirmation>
    );

  return (
    <section className="editor-box" aria-labelledby="duplicates-title">
      <h3 id="duplicates-title" tabIndex={-1} ref={title}>
        Revisar duplicados
      </h3>
      <p>
        Selecciona únicamente las apariciones que quieras eliminar. No se
        elimina ninguna automáticamente.
      </p>
      {groups.map((group) => (
        <fieldset key={group.tracks[0].id} className="duplicate-group">
          <legend>
            {group.tracks[0].title} — {group.tracks[0].artist ?? "Sin artista"}
          </legend>
          {group.tracks.map((track, index) => (
            <label key={track.id} className="checkbox-row">
              <input
                type="checkbox"
                checked={selected.includes(track.id)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((previous) =>
                    checked
                      ? [...previous, track.id]
                      : previous.filter((id) => id !== track.id),
                  );
                }}
              />
              <span>
                {index === 0 ? "Primera aparición" : `Copia potencial ${index}`}
                {` · posición ${positions.get(track.id)}`}
                {track.sourceRow ? ` · línea original ${track.sourceRow}` : ""}
                {track.album ? ` · ${track.album}` : ""}
                {track.version ? ` · ${track.version}` : ""} — {track.title}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          Conservar todas
        </button>
        <button
          type="button"
          className="primary"
          disabled={!selected.length}
          onClick={() => setConfirming(true)}
        >
          Revisar eliminación ({selected.length})
        </button>
      </div>
    </section>
  );
}
