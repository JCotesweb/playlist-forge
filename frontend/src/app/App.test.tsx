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
    within(screen.getByRole("list", { name: "Canciones de la lista" }))
      .getAllByRole("listitem")
      .map((item) => item.querySelector(".track-detail")?.textContent),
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
  fireEvent.click(screen.getByRole("button", { name: "Reemplazar lista" }));
  expect(screen.queryByText(/varios separadores/)).toBeNull();
});

function startReview(raw: string) {
  render(<App />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: raw } });
  click("Revisar lista");
}
function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function editTitle(value: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
    target: { value },
  });
}
function titles() {
  return within(screen.getByRole("list", { name: "Canciones de la lista" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("strong")?.textContent);
}

test("adds, edits, orders, and preserves changes when going back", () => {
  startReview("A - Primera\nB - Segunda");
  click("Añadir canción");
  click("Guardar canción");
  expect(screen.getByRole("alert").textContent).toContain(
    "Introduce el título",
  );
  editTitle("Tercera");
  click("Guardar canción");
  expect(titles()).toEqual(["Primera", "Segunda", "Tercera"]);
  expect(document.activeElement?.textContent).toBe("Añadir canción");
  click(/Editar canción 2/);
  editTitle("Segunda editada");
  fireEvent.change(
    screen.getByRole("textbox", { name: "Versión (opcional)" }),
    { target: { value: "Directo" } },
  );
  click("Guardar canción");
  click(/Subir canción 2/);
  expect(titles()).toEqual(["Segunda editada", "Primera", "Tercera"]);
  click(/Bajar canción 1/);
  expect(titles()).toEqual(["Primera", "Segunda editada", "Tercera"]);
  click("Atrás");
  click("Revisar lista");
  expect(titles()).toEqual(["Primera", "Segunda editada", "Tercera"]);
  expect(screen.getByText("Versión: Directo")).toBeTruthy();
});

test("cancelled edits, deletion and clearing do not alter the draft; confirmed removal does", () => {
  startReview("A - Primera\nB - Segunda");
  click(/Editar canción 1/);
  editTitle("Otro");
  click("Cancelar");
  expect(titles()).toEqual(["Primera", "Segunda"]);
  click(/Eliminar canción 1/);
  click("Cancelar");
  expect(titles()).toEqual(["Primera", "Segunda"]);
  click(/Eliminar canción 1/);
  click("Eliminar canción");
  expect(titles()).toEqual(["Segunda"]);
  click("Vaciar lista");
  click("Cancelar");
  expect(titles()).toEqual(["Segunda"]);
  click("Vaciar lista");
  click("Vaciar lista");
  expect(screen.getByRole("status").textContent).toContain("0 canciones");
  expect(screen.getByText(/No hay canciones/)).toBeTruthy();
});

test("duplicate review starts unselected, allows preserving all and removes only selected after confirmation", () => {
  startReview("A - Tema\nB - Otro\na - tema");
  click("Revisar duplicados (1)");
  const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
  expect(boxes.every((box) => !box.checked)).toBe(true);
  expect(
    (
      screen.getByRole("button", {
        name: "Revisar eliminación (0)",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(boxes[1]);
  click("Conservar todas");
  expect(titles()).toEqual(["Tema", "Otro", "tema"]);
  click("Revisar duplicados (1)");
  fireEvent.click(screen.getAllByRole("checkbox")[1]);
  click("Revisar eliminación (1)");
  click("Cancelar");
  expect((screen.getAllByRole("checkbox")[1] as HTMLInputElement).checked).toBe(
    true,
  );
  click("Revisar eliminación (1)");
  click("Eliminar seleccionadas");
  expect(titles()).toEqual(["Tema", "Otro"]);
});

test("replacing edited draft requires confirmation and original draft can be resumed", () => {
  startReview("A - Primera");
  click(/Editar canción 1/);
  editTitle("Cambiada");
  click("Guardar canción");
  click("Atrás");
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "B - Nueva" },
  });
  click("Revisar lista");
  expect(
    screen.getByRole("heading", { name: "¿Reemplazar el borrador?" }),
  ).toBeTruthy();
  click("Cancelar");
  click("Volver al borrador");
  expect(titles()).toEqual(["Cambiada"]);
  click("Atrás");
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
    "B - Nueva",
  );
  click("Revisar lista");
  click("Reemplazar lista");
  expect(titles()).toEqual(["Nueva"]);
});

test("warns before abandoning text but removes the listener when it is cleared", () => {
  render(<App />);
  const input = screen.getByRole("textbox");
  const first = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(first);
  expect(first.defaultPrevented).toBe(false);
  fireEvent.change(input, { target: { value: "A - Tema" } });
  const draft = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(draft);
  expect(draft.defaultPrevented).toBe(true);
  fireEvent.change(input, { target: { value: "" } });
  const empty = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(empty);
  expect(empty.defaultPrevented).toBe(false);
});

test("help and privacy are available without replacing the draft", () => {
  render(<App />);
  const input = screen.getByRole("textbox", { name: "Lista de canciones" });
  fireEvent.change(input, { target: { value: "A - Tema" } });
  expect(screen.getByText("Ayuda y privacidad")).toBeTruthy();
  expect(screen.getByText("Cómo preparar tu lista")).toBeTruthy();
  expect(screen.getByText("Datos y privacidad")).toBeTruthy();
  expect((input as HTMLTextAreaElement).value).toBe("A - Tema");
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});
