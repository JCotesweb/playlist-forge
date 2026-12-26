import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";

interface Props {
  count: number;
  onBack: () => void;
  onExport: () => void;
}

export function Destination({ count, onBack, onExport }: Props) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="panel" aria-labelledby="destination-title">
      <h2 id="destination-title" ref={heading} tabIndex={-1}>
        {t("chooseDestination")}
      </h2>
      <p>{t("destinationCount", { count })}</p>
      <div className="destination-option">
        <h3>{t("export")}</h3>
        <p>{t("exportHelp")}</p>
        <button
          type="button"
          className="primary"
          disabled={!count}
          onClick={onExport}
        >
          {t("export")}
        </button>
      </div>
      <div className="destination-option">
        <h3>{t("createSpotify")}</h3>
        <p>{t("spotifyDisabled")}</p>
      </div>
      <div className="actions">
        <button type="button" onClick={onBack}>
          {t("back")}
        </button>
      </div>
    </section>
  );
}
