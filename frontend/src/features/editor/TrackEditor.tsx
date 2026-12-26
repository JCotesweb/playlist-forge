import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [announcement, setAnnouncement] = useState<{
    key: string;
    position?: number;
  } | null>(null);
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
    setAnnouncement({ key: message });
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
            track ? "updated" : "added",
          )
        }
      />
    );
  }
  if (mode.kind === "remove") {
    const track = tracks.find((item) => item.id === mode.id);
    return (
      <Confirmation
        title={t("removeTitle")}
        actionLabel={t("removeSong")}
        onCancel={close}
        onConfirm={() => apply({ type: "remove", ids: [mode.id] }, "removed")}
      >
        {t("removeBody", { title: track?.title ?? t("selectedSong") })}
      </Confirmation>
    );
  }
  if (mode.kind === "clear") {
    return (
      <Confirmation
        title={t("clearTitle")}
        actionLabel={t("clear")}
        onCancel={close}
        onConfirm={() =>
          apply(
            { type: "remove", ids: tracks.map((track) => track.id) },
            "cleared",
          )
        }
      >
        {t("clearBody")}
      </Confirmation>
    );
  }
  if (mode.kind === "duplicates") {
    return (
      <DuplicateReview
        groups={duplicates}
        positions={new Map(tracks.map((track, index) => [track.id, index + 1]))}
        onCancel={close}
        onRemove={(ids) => apply({ type: "remove", ids }, "duplicatesRemoved")}
      />
    );
  }

  return (
    <>
      <h3 ref={fallback} tabIndex={-1}>
        {t("trackList")}
      </h3>
      <div className="editor-toolbar">
        <button
          id="editor-add"
          type="button"
          className="primary"
          disabled={tracks.length >= MAX_TRACKS}
          onClick={(event) => open({ kind: "add" }, event.currentTarget)}
        >
          {t("add")}
        </button>
        <button
          id="editor-duplicates"
          type="button"
          disabled={!duplicates.length}
          onClick={(event) => open({ kind: "duplicates" }, event.currentTarget)}
        >
          {t("duplicatesCount", { count: duplicates.length })}
        </button>
        <button
          id="editor-clear"
          type="button"
          disabled={!tracks.length}
          onClick={(event) => open({ kind: "clear" }, event.currentTarget)}
        >
          {t("clear")}
        </button>
      </div>
      {tracks.length >= MAX_TRACKS && <p>{t("limit", { max: MAX_TRACKS })}</p>}
      <p className="sr-only" aria-live="polite">
        {announcement &&
          t(announcement.key, { position: announcement.position })}
      </p>
      {tracks.length === 0 && <p>{t("emptyDraft")}</p>}
      <ol className="track-list" aria-label={t("trackList")}>
        {tracks.map((track, index) => (
          <li key={track.id}>
            <div className="track-detail">
              <strong>{track.title}</strong>
              <span>{track.artist ?? t("noArtist")}</span>
              {track.album && <span>{t("album", { value: track.album })}</span>}
              {track.version && (
                <span>{t("version", { value: track.version })}</span>
              )}
            </div>
            <div className="track-controls">
              <button
                type="button"
                aria-label={t("upAria", {
                  index: index + 1,
                  title: track.title,
                })}
                aria-disabled={index === 0}
                onClick={() => {
                  if (index > 0) {
                    onChange({ type: "move", id: track.id, direction: -1 });
                    setAnnouncement({ key: "moved", position: index });
                  }
                }}
              >
                {t("moveUp")}
              </button>
              <button
                type="button"
                aria-label={t("downAria", {
                  index: index + 1,
                  title: track.title,
                })}
                aria-disabled={index === tracks.length - 1}
                onClick={() => {
                  if (index < tracks.length - 1) {
                    onChange({ type: "move", id: track.id, direction: 1 });
                    setAnnouncement({ key: "moved", position: index + 2 });
                  }
                }}
              >
                {t("moveDown")}
              </button>
              <button
                id={`edit-track-${track.id}`}
                type="button"
                aria-label={t("editAria", {
                  index: index + 1,
                  title: track.title,
                })}
                onClick={(event) =>
                  open({ kind: "edit", id: track.id }, event.currentTarget)
                }
              >
                {t("edit")}
              </button>
              <button
                id={`remove-track-${track.id}`}
                type="button"
                aria-label={t("removeAria", {
                  index: index + 1,
                  title: track.title,
                })}
                onClick={(event) =>
                  open({ kind: "remove", id: track.id }, event.currentTarget)
                }
              >
                {t("remove")}
              </button>
            </div>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" onClick={onBack}>
          {t("back")}
        </button>
        <button
          type="button"
          className="primary"
          disabled={!tracks.length}
          onClick={onContinue}
        >
          {t("next")}
        </button>
      </div>
    </>
  );
}
