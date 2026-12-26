import { createInstance } from "i18next";
import es from "./es.json";
import en from "./en.json";
import type { Language } from "../features/preferences/preferencesService";

/** Bundled dictionaries: no translation network requests or language cookies. */
export function createI18n(language: Language) {
  const instance = createInstance();
  void instance.init({
    resources: { es: { translation: es }, en: { translation: en } },
    lng: language,
    fallbackLng: "en",
    supportedLngs: ["es", "en"],
    initAsync: false,
    interpolation: { escapeValue: false, skipOnVariables: true },
    react: { useSuspense: false },
  });
  return instance;
}
