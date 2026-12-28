import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Track } from "../../domain/track";
import { PlaylistForm } from "../playlists/PlaylistForm";
import {
  AuthFailure,
  type SpotifyAuth,
  type AuthView,
} from "../auth/spotifyAuth";
import { Confirmation } from "../editor/Confirmation";
import {
  excludeMatch,
  matchTrack,
  selectCandidate,
  type TrackMatch,
} from "./matchService";
import { SEARCH_BATCH } from "./spotifySearch";
import spotifyBlack from "./assets/spotify-black.png";
import spotifyWhite from "./assets/spotify-white.png";

export function MatchPanel({
  auth,
  tracks,
  view,
}: {
  auth: SpotifyAuth;
  tracks: Track[];
  view: AuthView;
}) {
  const { t } = useTranslation();
  const [results, setResults] = useState<Map<string, TrackMatch>>(
    () => new Map(),
  );
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<string>();
  const [error, setError] = useState<string>();
  const [failedId, setFailedId] = useState<string>();
  const [exclude, setExclude] = useState<string>();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const pending = tracks.filter((track) => !results.has(track.id));
  const confirmed = [...results.values()].filter(
    (result) => result.status === "confirmed",
  ).length;

  function updateMatch(id: string, update: (match: TrackMatch) => TrackMatch) {
    setResults((previous) => {
      const match = previous.get(id);
      return match ? new Map(previous).set(id, update(match)) : previous;
    });
  }

  async function search() {
    if (controller.current || !pending.length || view.playlistBusy) return;
    const run = new AbortController();
    controller.current = run;
    setBusy(true);
    setError(undefined);
    setFailedId(undefined);
    let currentId: string | undefined;
    try {
      for (const track of pending.slice(0, SEARCH_BATCH)) {
        if (run.signal.aborted) break;
        setActive(track.id);
        currentId = track.id;
        const candidates = await auth.searchTracks(track, run.signal);
        if (run.signal.aborted) break;
        setResults((previous) =>
          new Map(previous).set(track.id, matchTrack(track, candidates)),
        );
      }
    } catch (failure) {
      if (!run.signal.aborted) {
        setFailedId(currentId);
        setError(failure instanceof AuthFailure ? failure.reason : "network");
      }
    } finally {
      if (controller.current === run) {
        controller.current = null;
        setBusy(false);
        setActive(undefined);
      }
    }
  }

  return (
    <section className="match-panel" aria-labelledby="match-title">
      <h4 id="match-title">{t("matchTitle")}</h4>
      <p>{t("matchHelp", { count: SEARCH_BATCH })}</p>
      <p role="status">
        {t("matchProgress", {
          done: tracks.length - pending.length,
          total: tracks.length,
          confirmed,
        })}
      </p>
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={
            busy || view.playlistBusy || !pending.length || error === "quota"
          }
          onClick={() => void search()}
        >
          {t("matchSearch")}
        </button>
        {busy && (
          <button type="button" onClick={() => controller.current?.abort()}>
            {t("matchStop")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert">
          {t(
            "matchError_" +
              (["quota", "limited", "search", "network"].includes(error)
                ? error
                : "network"),
          )}
        </p>
      )}
      {exclude && (
        <Confirmation
          title={t("matchExcludeTitle")}
          actionLabel={t("matchExclude")}
          onCancel={() => setExclude(undefined)}
          onConfirm={() => {
            updateMatch(exclude, excludeMatch);
            setExclude(undefined);
          }}
        >
          {t("matchExcludeHelp")}
        </Confirmation>
      )}
      <p>{t("matchScoreHelp")}</p>
      <div className="spotify-attribution">
        <img className="spotify-logo-black" src={spotifyBlack} alt="Spotify" />
        <img className="spotify-logo-white" src={spotifyWhite} alt="Spotify" />
      </div>
      <ol className="match-list">
        {tracks.map((track) => {
          const result = results.get(track.id);
          return (
            <li key={track.id}>
              <strong>
                {track.artist ? track.artist + " — " : ""}
                {track.title}
              </strong>
              <p>
                {t(
                  "matchStatus_" +
                    (result?.status ??
                      (active === track.id
                        ? "searching"
                        : failedId === track.id
                          ? "error"
                          : "pending")),
                )}
              </p>
              {result?.selectedTrack && (
                <p>
                  {t("matchSelected")}:{" "}
                  <a
                    className="template-link"
                    href={result.selectedTrack.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {result.selectedTrack.title} —{" "}
                    {result.selectedTrack.artists.join(", ")}
                  </a>
                  {" — " +
                    t("matchMethod_" + result.selectionMethod) +
                    " · " +
                    t("matchScore", { score: result.confidence })}
                  {result.selectedTrack.explicit
                    ? " — " + t("matchExplicit")
                    : ""}
                </p>
              )}
              {result && (
                <>
                  {result.candidates.length > 0 && (
                    <details className="manual-search">
                      <summary>
                        {t("matchCandidates", {
                          count: result.candidates.length,
                        })}
                      </summary>
                      <ul className="match-candidates">
                        {result.candidates.map((candidate) => (
                          <li key={candidate.track.spotifyId}>
                            <a
                              className="template-link"
                              href={candidate.track.spotifyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {candidate.track.title}
                            </a>
                            <p>
                              {candidate.track.artists.join(", ")} —{" "}
                              {candidate.track.album}
                              {candidate.track.explicit
                                ? " — " + t("matchExplicit")
                                : ""}
                            </p>
                            <p>
                              {t("matchScore", { score: candidate.confidence })}
                              {candidate.track.isPlayable === false
                                ? " — " + t("matchUnavailable")
                                : ""}
                            </p>
                            <button
                              type="button"
                              disabled={
                                view.playlistBusy ||
                                candidate.track.isPlayable === false ||
                                result.selectedTrack?.spotifyId ===
                                  candidate.track.spotifyId
                              }
                              onClick={() =>
                                updateMatch(track.id, (previous) =>
                                  selectCandidate(
                                    previous,
                                    candidate.track.spotifyId,
                                  ),
                                )
                              }
                            >
                              {t("matchChoose")}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {result.status === "excluded" ? (
                    <button
                      type="button"
                      disabled={view.playlistBusy}
                      onClick={() =>
                        updateMatch(track.id, (previous) =>
                          matchTrack(
                            track,
                            previous.candidates.map((item) => item.track),
                          ),
                        )
                      }
                    >
                      {t("matchRestore")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={view.playlistBusy}
                      onClick={() => setExclude(track.id)}
                    >
                      {t("matchExclude")}
                    </button>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {!view.playlist && (
        <PlaylistForm
          auth={auth}
          tracks={tracks}
          matches={results}
          busy={busy || view.playlistBusy === true}
        />
      )}
    </section>
  );
}
