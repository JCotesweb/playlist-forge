import { useTranslation } from "react-i18next";

export function HelpPanel() {
  const { t } = useTranslation();
  const base = import.meta.env.BASE_URL;
  return (
    <details className="help-panel">
      <summary>{t("helpTitle")}</summary>
      <div className="help-content">
        <section aria-labelledby="help-prepare">
          <h2 id="help-prepare">{t("helpPrepare")}</h2>
          <p>{t("helpFormats")}</p>
          <p>{t("helpWorkflow")}</p>
        </section>
        <section aria-labelledby="help-spotify">
          <h2 id="help-spotify">{t("helpSpotify")}</h2>
          <p>{t("helpSpotifyScope")}</p>
          <p>{t("helpLimits")}</p>
        </section>
        <section aria-labelledby="help-privacy">
          <h2 id="help-privacy">{t("helpPrivacy")}</h2>
          <p>{t("helpLocalData")}</p>
          <p>{t("helpOAuthData")}</p>
          <p>{t("helpExternalData")}</p>
          <p>{t("helpPublicData")}</p>
          <ul className="help-links">
            <li>
              <a
                href={t("helpSpotifyPrivacyUrl")}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("helpSpotifyPrivacyLink")}
              </a>
            </li>
            <li>
              <a
                href="https://www.spotify.com/account/apps/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("authRevokeLink")}
              </a>
            </li>
            <li>
              <a
                href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("helpHostingPrivacyLink")}
              </a>
            </li>
          </ul>
        </section>
        <section aria-labelledby="help-about">
          <h2 id="help-about">{t("helpAbout")}</h2>
          <p>{t("helpContact")}</p>
          <ul className="help-links">
            <li>
              <a
                href="https://github.com/JCotesweb/playlist-forge/issues"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("helpGitHub")}
              </a>
            </li>
            <li>
              <a
                href="https://jcotesweb.github.io/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("helpPortfolio")}
              </a>
            </li>
            <li>
              <a
                href={base + "licenses/barlow-condensed-OFL.txt"}
                target="_blank"
                rel="noopener noreferrer"
              >
                Barlow Condensed — OFL
              </a>
            </li>
            <li>
              <a
                href={base + "licenses/inter-OFL.txt"}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inter — OFL
              </a>
            </li>
          </ul>
        </section>
      </div>
    </details>
  );
}
