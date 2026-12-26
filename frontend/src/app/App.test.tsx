import {
  render,
  screen,
  cleanup,
  fireEvent,
  within,
} from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App";

afterEach(cleanup);

test("renders the initial accessible application shell", () => {
  render(<App />);
  expect(screen.getByRole("main")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Playlist Forge", level: 1 }),
  ).toBeTruthy();
});

test("validates invalid rows and keeps the entered text", () => {
  render(<App />);
  const input = screen.getByRole("textbox", { name: "Lista de canciones" });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "Introduce al menos una canción",
  );
  fireEvent.change(input, { target: { value: "A - B\nA -" } });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByRole("alert").textContent).toContain("Línea 2");
  expect((input as HTMLTextAreaElement).value).toBe("A - B\nA -");
});

test("reviews songs in order, preserves duplicates and returns to the original draft", () => {
  render(<App />);
  const raw = "A - B\nSolo título\nA - B";
  fireEvent.change(screen.getByRole("textbox"), { target: { value: raw } });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByRole("status").textContent).toContain("3 canciones");
  // The navigation list and review list coexist: scope to the review section.
  expect(
    within(screen.getByRole("region", { name: "Revisar lista" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["BA", "Solo títuloSin artista", "BA"]);
  fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(raw);
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByRole("status").textContent).toContain("3 canciones");
});

test("renders user HTML as literal text and does not persist the draft", () => {
  render(<App />);
  const value = "<img src=x onerror=alert(1)>";
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByText(value)).toBeTruthy();
  expect(screen.queryByRole("img")).toBeNull();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});

test("shows warnings for ambiguous entries, then accepts corrected text", () => {
  render(<App />);
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "A - B - C" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.getByText(/varios separadores/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "A - B" } });
  fireEvent.click(screen.getByRole("button", { name: "Revisar lista" }));
  expect(screen.queryByText(/varios separadores/)).toBeNull();
});
