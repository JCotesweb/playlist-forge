import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { PREFERENCES_KEY } from "../features/preferences/preferencesService";
import { createI18n } from "../i18n/createI18n";
import en from "../i18n/en.json";
import es from "../i18n/es.json";

afterEach(cleanup);
const button = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const select = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name }), {
    target: { value },
  });

test("language and theme switch without losing in-progress draft or form; only preferences persist", () => {
  render(<App />);
  expect(document.documentElement.lang).toBe("es");
  expect(document.documentElement.dataset.theme).toBe("system");
  expect(localStorage.length).toBe(0);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Lista de canciones" }),
    { target: { value: "A - B\nC" } },
  );
  button("Revisar lista");
  button(/Editar canción 1/);
  fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
    target: { value: "Edited <img>" },
  });
  select("Idioma", "en");
  expect(document.documentElement.lang).toBe("en");
  expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
    "value",
    "Edited <img>",
  );
  select("Theme", "dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  button("Save song");
  expect(
    within(screen.getByRole("list", { name: "Songs in the list" })).getByText(
      "Edited <img>",
    ),
  ).toBeTruthy();
  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("2 songs in the list.");
  button("Continue");
  expect(
    screen.getByRole("heading", { name: "Choose destination" }),
  ).toBeTruthy();
  button("Export list");
  expect(screen.getByRole("button", { name: "Download CSV" })).toBeTruthy();
  expect(localStorage.length).toBe(1);
  expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toEqual({
    language: "en",
    theme: "dark",
  });
  cleanup();
  render(<App />);
  expect(screen.getByRole("heading", { name: "Import songs" })).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Song list" })).toHaveProperty(
    "value",
    "",
  );
  expect(document.documentElement.dataset.theme).toBe("dark");
  select("Theme", "system");
  select("Language", "auto");
  expect(document.documentElement.lang).toBe("es");
  expect(localStorage.length).toBe(0);
});

test("automatic detects browser change; explicit selection is not overridden", () => {
  // The setup spies on the navigator getter; replace the value via a new spy.
  const browser = vi.spyOn(navigator, "languages", "get");
  browser.mockReturnValue(["fr-FR"]);
  render(<App />);
  expect(screen.getByRole("heading", { name: "Import songs" })).toBeTruthy();
  browser.mockReturnValue(["es-MX"]);
  act(() => {
    window.dispatchEvent(new Event("languagechange"));
  });
  expect(
    screen.getByRole("heading", { name: "Importar canciones" }),
  ).toBeTruthy();
  select("Idioma", "en");
  act(() => {
    window.dispatchEvent(new Event("languagechange"));
  });
  expect(document.documentElement.lang).toBe("en");
});

test("already-visible validation errors update when language changes", () => {
  render(<App />);
  button("Revisar lista");
  expect(screen.getByRole("alert").textContent).toContain(
    "Introduce al menos una canción",
  );
  select("Idioma", "en");
  expect(screen.getByRole("alert").textContent).toContain(
    "Enter at least one song",
  );
});

test("catalogs have identical keys and interpolation placeholders; user variables remain literal", () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  for (const key of Object.keys(es) as (keyof typeof es)[]) {
    expect(en[key].match(/\{\{\w+\}\}/g)?.sort() ?? []).toEqual(
      es[key].match(/\{\{\w+\}\}/g)?.sort() ?? [],
    );
  }
  const i18n = createI18n("en");
  const user = "<img src=x> $t(preferences) {{index}}";
  expect(i18n.t("editAria", { index: 1, title: user })).toBe(
    "Edit song 1: " + user,
  );
  expect(i18n.t("reviewCount", { count: 1 })).toBe("1 song in the list.");
});
