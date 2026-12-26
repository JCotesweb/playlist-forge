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

afterEach(cleanup);

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function select(file: File) {
  fireEvent.change(screen.getByLabelText("Archivo CSV"), {
    target: { files: [file] },
  });
}

function titles() {
  return within(screen.getByRole("list", { name: "Canciones de la lista" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("strong")?.textContent);
}

test("previews CSV without importing, confirms, edits and preserves the imported draft", async () => {
  render(<App />);
  click("CSV");
  expect(
    screen
      .getByRole("link", { name: "Descargar plantilla CSV" })
      .getAttribute("href"),
  ).toContain("plantilla.csv");
  select(
    new File(
      ["artist;title;album;version\nA;Tema;Disco;Directo\n;Otro;;"],
      "lista.csv",
    ),
  );
  expect(await screen.findByText("2 canciones válidas.")).toBeTruthy();
  expect(
    screen.getByRole("list", { name: "Canciones válidas del CSV" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("list", { name: "Canciones de la lista" }),
  ).toBeNull();
  click("Confirmar importación");
  expect(titles()).toEqual(["Tema", "Otro"]);
  expect(screen.getByText("Álbum: Disco")).toBeTruthy();
  click(/Editar canción 1/);
  fireEvent.change(screen.getByRole("textbox", { name: "Título" }), {
    target: { value: "Editado" },
  });
  click("Guardar canción");
  click("Atrás");
  expect(screen.getByText("2 canciones válidas.")).toBeTruthy();
  click("Confirmar importación");
  expect(titles()).toEqual(["Editado", "Otro"]);
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});

test("invalid files show row errors, block importing, and allow reselection", async () => {
  render(<App />);
  click("CSV");
  select(new File(["title,artist\nTema,A\n,B"], "invalido.csv"));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Registro 3",
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Confirmar importación",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  select(new File(["title\nNuevo"], "valido.csv"));
  expect(await screen.findByText("1 canción válida.")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
  click("Confirmar importación");
  expect(titles()).toEqual(["Nuevo"]);
});

test("changing source requires replacement confirmation; cancelling preserves edits and text", async () => {
  render(<App />);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Lista de canciones" }),
    { target: { value: "A - Original" } },
  );
  click("Revisar lista");
  click("Atrás");
  click("CSV");
  select(new File(["title\nNueva"], "nueva.csv"));
  await screen.findByText("1 canción válida.");
  click("Confirmar importación");
  expect(
    screen.getByRole("heading", { name: "¿Reemplazar el borrador?" }),
  ).toBeTruthy();
  click("Cancelar");
  click("Volver al borrador");
  expect(titles()).toEqual(["Original"]);
  click("Atrás");
  click("Confirmar importación");
  click("Reemplazar lista");
  expect(titles()).toEqual(["Nueva"]);
  click("Atrás");
  click("Texto");
  expect(
    (
      screen.getByRole("textbox", {
        name: "Lista de canciones",
      }) as HTMLTextAreaElement
    ).value,
  ).toBe("A - Original");
  click("Revisar lista");
  expect(
    screen.getByRole("heading", { name: "¿Reemplazar el borrador?" }),
  ).toBeTruthy();
  click("Reemplazar lista");
  expect(titles()).toEqual(["Original"]);
});

test("late file reads cannot replace a newer or cleared selection", async () => {
  render(<App />);
  click("CSV");
  const slow = new File(["title\nObsoleto"], "lento.csv");
  let finish: (value: ArrayBuffer) => void = () => undefined;
  vi.spyOn(slow, "arrayBuffer").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  select(slow);
  expect(screen.getByText("Leyendo archivo…")).toBeTruthy();
  select(new File(["title\nActual"], "actual.csv"));
  await screen.findByText("Actual");
  await act(async () => {
    finish(new TextEncoder().encode("title\nObsoleto").buffer as ArrayBuffer);
  });
  expect(screen.queryByText("Obsoleto")).toBeNull();
  expect(screen.getByText("Actual")).toBeTruthy();
  click("Quitar archivo");
  expect(screen.queryByText("Actual")).toBeNull();
});

test("CSV selection persists when switching tabs and renders markup as literal text", async () => {
  render(<App />);
  click("CSV");
  select(new File(['title\n"<img src=x onerror=alert(1)>"'], "texto.csv"));
  await screen.findByText("<img src=x onerror=alert(1)>");
  click("Texto");
  click("CSV");
  expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  expect(screen.queryByRole("img")).toBeNull();
});
