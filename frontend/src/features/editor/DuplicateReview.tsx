import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!confirming) title.current?.focus();
  }, [confirming]);

  if (confirming)
    return (
      <Confirmation
        title={t("removeSelectedTitle")}
        actionLabel={t("removeSelected")}
        onCancel={() => setConfirming(false)}
        onConfirm={() => onRemove(selected)}
      >
        {t("removeSelectedCount", { count: selected.length })}
      </Confirmation>
    );

  return (
    <section className="editor-box" aria-labelledby="duplicates-title">
      <h3 id="duplicates-title" tabIndex={-1} ref={title}>
        {t("duplicatesReview")}
      </h3>
      <p>{t("duplicatesHelp")}</p>
      {groups.map((group) => (
        <fieldset key={group.tracks[0].id} className="duplicate-group">
          <legend>
            {group.tracks[0].title} — {group.tracks[0].artist ?? t("noArtist")}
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
                {index === 0 ? t("first") : t("copyPotential", { index })}
                {t("position", { position: positions.get(track.id) })}
                {track.sourceRow
                  ? t("originalRow", { row: track.sourceRow })
                  : ""}
                {track.album ? ` · ${track.album}` : ""}
                {track.version ? ` · ${track.version}` : ""} — {track.title}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="actions">
        <button type="button" onClick={onCancel}>
          {t("keepAll")}
        </button>
        <button
          type="button"
          className="primary"
          disabled={!selected.length}
          onClick={() => setConfirming(true)}
        >
          {t("reviewRemoval", { count: selected.length })}
        </button>
      </div>
    </section>
  );
}
