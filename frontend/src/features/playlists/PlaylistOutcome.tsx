import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { AuthView, SpotifyAuth } from "../auth/spotifyAuth";
import spotifyBlack from "../matching/assets/spotify-black.png";
import spotifyWhite from "../matching/assets/spotify-white.png";

export function PlaylistOutcome({
  auth,
  view,
}: {
  auth: SpotifyAuth;
  view: AuthView;
}) {
  const { t } = useTranslation();
  const result = view.playlist;
  const heading = useRef<HTMLHeadingElement>(null);
  const hasResult = Boolean(result);
  useEffect(() => {
    if (hasResult) heading.current?.focus();
  }, [hasResult]);
  if (!result) return null;
  const connected = view.status === "connected";
  const busy = view.playlistBusy === true;
  return (
    <section className="notice" aria-labelledby="playlist-result-title">
      <h3 id="playlist-result-title" ref={heading} tabIndex={-1}>
        {t("playlistResult")}
      </h3>
      <p role="status">{t("playlistStatus_" + result.status)}</p>
      <p>
        {t("playlistSummary", {
          included: result.expected,
          omitted: result.omitted,
        })}
      </p>
      {result.verified !== undefined ? (
        <p>
          {t("playlistVerified", {
            done: result.verified,
            total: result.expected,
          })}
        </p>
      ) : (
        <p>
          {t("playlistAcknowledged", {
            done: result.acknowledged,
            total: result.expected,
          })}
        </p>
      )}
      {result.id && !busy && result.status !== "success" && (
        <p>
          {t(
            result.insertionStarted
              ? "playlistInsertionStarted"
              : result.canResume
                ? "playlistReadyToInsert"
                : "playlistInsertionNotStarted",
          )}
        </p>
      )}
      {result.reason && result.status !== "success" && (
        <p>
          {t("playlistReason_" + result.reason, {
            defaultValue: t("playlistReason_other"),
          })}
        </p>
      )}
      {!busy &&
        !result.insertionStarted &&
        result.reason === "visibilityMismatch" && (
          <p>
            {result.privacyRepairFailed
              ? t("playlistPrivacyAutomaticFailed") + " "
              : ""}
            {t("playlistVisibilityRecovery")}
          </p>
        )}
      {result.id && (
        <>
          <div className="spotify-attribution">
            <img
              className="spotify-logo-black"
              src={spotifyBlack}
              alt="Spotify"
            />
            <img
              className="spotify-logo-white"
              src={spotifyWhite}
              alt="Spotify"
            />
          </div>
          <a
            className="template-link"
            href={"https://open.spotify.com/playlist/" + result.id}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("playlistOpen")}
          </a>
        </>
      )}
      {!busy && result.status !== "success" && result.status !== "failed" && (
        <p>{t(result.id ? "playlistManualKnown" : "playlistManualUnknown")}</p>
      )}
      <div className="actions">
        {result.id && result.status !== "success" && connected && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void auth.checkCreatedPlaylist()}
          >
            {t("playlistCheck")}
          </button>
        )}
        {result.canResume && connected && !busy && (
          <button
            type="button"
            onClick={() => void auth.resumeCreatedPlaylist()}
          >
            {t(
              result.insertionStarted ? "playlistResume" : "playlistInsertNow",
            )}
          </button>
        )}
        {["success", "failed"].includes(result.status) && connected && (
          <button
            type="button"
            disabled={busy}
            onClick={() => auth.clearCompletedPlaylist()}
          >
            {t("playlistNewAttempt")}
          </button>
        )}
      </div>
    </section>
  );
}
