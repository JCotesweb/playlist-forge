import { useTranslation } from "react-i18next";
import type { PlaylistDraft } from "../../domain/track";
import type { AuthView, SpotifyAuth } from "./spotifyAuth";

export function AuthControls({
  auth,
  view,
  draft,
}: {
  auth: SpotifyAuth;
  view: AuthView;
  draft: PlaylistDraft;
}) {
  const { t } = useTranslation();
  const busy = ["preparing", "redirecting", "checking"].includes(view.status);
  return (
    <>
      <p>{t("authLocalOnly")}</p>
      <p>{t("authPrivacyRepairNotice")}</p>
      <p>{t("authReturnNotice")}</p>
      <button
        className="primary"
        type="button"
        disabled={busy || view.status === "connected"}
        onClick={() => {
          void auth.begin(draft);
        }}
      >
        {t("authConnect")}
      </button>
    </>
  );
}

export function AuthStatus({
  auth,
  view,
}: {
  auth: SpotifyAuth;
  view: AuthView;
}) {
  const { t } = useTranslation();
  if (view.status === "idle") return null;
  const error = view.error;
  return (
    <section className="notice" aria-label={t("authStatus")}>
      {view.status === "connected" ? (
        <p role="status">
          {t("authConnected")}
          {view.name ? " — " + view.name : ""}
        </p>
      ) : view.status === "error" ? (
        <p role="alert">{t("authError_" + (error ?? "network"))}</p>
      ) : (
        <p role="status">{t("authWorking")}</p>
      )}
      {view.status === "connected" && (
        <button
          type="button"
          disabled={view.searching || view.playlistBusy}
          onClick={() => {
            void auth.checkAccess();
          }}
        >
          {t("authVerify")}
        </button>
      )}
      <button
        type="button"
        disabled={view.playlistBusy}
        onClick={auth.disconnect}
      >
        {t(view.status === "connected" ? "authDisconnect" : "authCancel")}
      </button>
      {view.playlist && <p>{t("playlistDisconnectWarning")}</p>}
      <p>
        {t("authRevokeHint")}{" "}
        <a
          className="template-link"
          href="https://www.spotify.com/account/apps/"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("authRevokeLink")}
        </a>
      </p>
    </section>
  );
}
