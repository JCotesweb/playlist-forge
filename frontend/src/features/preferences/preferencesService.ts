export type LanguagePreference = "auto" | "es" | "en";
export type Language = "es" | "en";
export type ThemePreference = "system" | "light" | "dark";
export type Preferences = {
  language: LanguagePreference;
  theme: ThemePreference;
};

export const PREFERENCES_KEY = "playlist-forge.preferences.v1";
export const defaults: Preferences = { language: "auto", theme: "system" };

export function isLanguagePreference(
  value: unknown,
): value is LanguagePreference {
  return value === "auto" || value === "es" || value === "en";
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function resolveLanguage(
  preference: LanguagePreference,
  languages: readonly string[],
): Language {
  if (preference !== "auto") return preference;
  for (const locale of languages) {
    const base = locale.toLowerCase().split("-")[0];
    if (base === "es" || base === "en") return base;
  }
  return "en";
}

/** Never retrieve or serialize any application draft or other browser data. */
export function readPreferences(): Preferences {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(PREFERENCES_KEY) ?? "null",
    );
    if (!stored || typeof stored !== "object") return { ...defaults };
    const values = stored as Record<string, unknown>;
    return {
      language: isLanguagePreference(values.language)
        ? values.language
        : defaults.language,
      theme: isThemePreference(values.theme) ? values.theme : defaults.theme,
    };
  } catch {
    return { ...defaults };
  }
}

export function savePreferences(preferences: Preferences): void {
  // A blocked or full browser storage must not stop the public app.
  try {
    if (
      preferences.language === defaults.language &&
      preferences.theme === defaults.theme
    ) {
      localStorage.removeItem(PREFERENCES_KEY);
    } else {
      localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify({
          language: preferences.language,
          theme: preferences.theme,
        }),
      );
    }
  } catch {
    // Preferences still apply in memory for this session.
  }
}

export function browserLanguages(): readonly string[] {
  return navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
}
