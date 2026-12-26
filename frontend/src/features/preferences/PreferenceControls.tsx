import { useTranslation } from "react-i18next";
import {
  isLanguagePreference,
  isThemePreference,
  type Preferences,
} from "./preferencesService";

interface Props {
  preferences: Preferences;
  onChange: (value: Preferences) => void;
}

export function PreferenceControls({ preferences, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="preferences" role="group" aria-label={t("preferences")}>
      <div>
        <label htmlFor="language-preference">{t("language")}</label>
        <select
          id="language-preference"
          value={preferences.language}
          onChange={(event) => {
            if (isLanguagePreference(event.target.value))
              onChange({ ...preferences, language: event.target.value });
          }}
        >
          <option value="auto">{t("automatic")}</option>
          <option value="es" lang="es">
            Español
          </option>
          <option value="en" lang="en">
            English
          </option>
        </select>
      </div>
      <div>
        <label htmlFor="theme-preference">{t("theme")}</label>
        <select
          id="theme-preference"
          value={preferences.theme}
          onChange={(event) => {
            if (isThemePreference(event.target.value))
              onChange({ ...preferences, theme: event.target.value });
          }}
        >
          <option value="system">{t("system")}</option>
          <option value="light">{t("light")}</option>
          <option value="dark">{t("dark")}</option>
        </select>
      </div>
    </div>
  );
}
