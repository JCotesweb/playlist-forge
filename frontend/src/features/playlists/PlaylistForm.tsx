import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Track } from "../../domain/track";
import type { SpotifyAuth } from "../auth/spotifyAuth";
import type { TrackMatch } from "../matching/matchService";
import {
  MAX_NAME,
  MAX_DESCRIPTION,
  selection,
  validPlan,
  type PlaylistPlan,
} from "./playlistService";

export function PlaylistForm({
  auth,
  tracks,
  matches,
  busy,
}: {
  auth: SpotifyAuth;
  tracks: Track[];
  matches: ReadonlyMap<string, TrackMatch>;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmed, setConfirmed] = useState<PlaylistPlan>();
  const { uris, omitted } = selection(tracks, matches);
  const plan: PlaylistPlan = {
    name: name.trim(),
    description,
    uris,
    omitted: omitted.length,
  };
  // Any changed candidate or form input invalidates the consent.
  const consentCurrent =
    confirmed !== undefined &&
    JSON.stringify(confirmed) === JSON.stringify(plan);
  return (
    <section
      className="editor-box playlist-form"
      aria-labelledby="playlist-form-title"
    >
      <h4 id="playlist-form-title">{t("playlistConfigure")}</h4>
      <p>{t("playlistPrivateOnly")}</p>
      <p role="status">
        {t("playlistSummary", {
          included: uris.length,
          omitted: omitted.length,
        })}
      </p>
      {!uris.length && <p>{t("playlistNoConfirmed")}</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && validPlan(plan))
            setConfirmed({ ...plan, uris: [...plan.uris] });
        }}
      >
        <label htmlFor="playlist-name">{t("playlistName")}</label>
        <input
          id="playlist-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME}
          required
          disabled={busy}
        />
        <label htmlFor="playlist-description">{t("playlistDescription")}</label>
        <textarea
          id="playlist-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={MAX_DESCRIPTION}
          rows={3}
          disabled={busy}
        />
        {omitted.length > 0 && (
          <details className="manual-search">
            <summary>
              {t("playlistOmittedList", { count: omitted.length })}
            </summary>
            <ol>
              {omitted.map((track) => (
                <li key={track.id}>
                  {track.artist ? track.artist + " — " : ""}
                  {track.title}
                </li>
              ))}
            </ol>
          </details>
        )}
        <button
          type="submit"
          className="primary"
          disabled={busy || !validPlan(plan)}
        >
          {t("playlistReviewCreate")}
        </button>
      </form>
      {confirmed && (
        <section className="notice" aria-labelledby="playlist-confirm-title">
          <h5 id="playlist-confirm-title">{t("playlistConfirmTitle")}</h5>
          {consentCurrent ? (
            <p>
              {t("playlistConfirmText", {
                name: confirmed.name,
                count: confirmed.uris.length,
                omitted: confirmed.omitted,
              })}
            </p>
          ) : (
            <p role="alert">{t("playlistChanged")}</p>
          )}
          <div className="actions">
            <button type="button" onClick={() => setConfirmed(undefined)}>
              {t("cancel")}
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || !consentCurrent}
              onClick={() => {
                if (!busy && consentCurrent)
                  void auth.createPrivatePlaylist(confirmed);
              }}
            >
              {t("playlistConfirmAction")}
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
