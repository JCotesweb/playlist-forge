import { expect, test, vi } from "vitest";
import {
  defaults,
  PREFERENCES_KEY,
  readPreferences,
  resolveLanguage,
  savePreferences,
} from "./preferencesService";

test("language preference and supported browser locales with English fallback", () => {
  expect(resolveLanguage("auto", ["es-ES"])).toBe("es");
  expect(resolveLanguage("auto", ["fr-FR", "ES-MX"])).toBe("es");
  expect(resolveLanguage("auto", ["en-GB", "es"])).toBe("en");
  expect(resolveLanguage("auto", ["fr", "ja"])).toBe("en");
  expect(resolveLanguage("auto", [])).toBe("en");
  expect(resolveLanguage("en", ["es"])).toBe("en");
  expect(resolveLanguage("es", ["en"])).toBe("es");
});

test("validates stored preferences independently and discards all unapproved fields", () => {
  expect(readPreferences()).toEqual(defaults);
  for (const invalid of ["{", "null", "true", "42", "[]"]) {
    localStorage.setItem(PREFERENCES_KEY, invalid);
    expect(readPreferences()).toEqual(defaults);
  }
  localStorage.setItem(
    PREFERENCES_KEY,
    JSON.stringify({ language: "xx", theme: "dark", tracks: ["secret"] }),
  );
  expect(readPreferences()).toEqual({ language: "auto", theme: "dark" });
  localStorage.setItem(
    PREFERENCES_KEY,
    JSON.stringify({ language: "es", theme: "<script>" }),
  );
  expect(readPreferences()).toEqual({ language: "es", theme: "system" });
  savePreferences({ language: "en", theme: "light" });
  expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toEqual({
    language: "en",
    theme: "light",
  });
  savePreferences(defaults);
  expect(localStorage.getItem(PREFERENCES_KEY)).toBeNull();
});

test("storage failure never blocks the app", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(readPreferences()).toEqual(defaults);
  expect(() =>
    savePreferences({ language: "es", theme: "dark" }),
  ).not.toThrow();
  expect(() => savePreferences(defaults)).not.toThrow();
});
