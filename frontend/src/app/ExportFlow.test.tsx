import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import {
  requestDownload,
  writeClipboard,
} from "../features/exporter/browserExport";

vi.mock("../features/exporter/browserExport", () => ({
  requestDownload: vi.fn(),
  writeClipboard: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(requestDownload).mockReset();
  vi.mocked(writeClipboard).mockReset();
});
afterEach(cleanup);

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function start(raw = "A - Tema\nOtra") {
  render(<App />);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Lista de canciones" }),
    { target: { value: raw } },
  );
  click("Revisar lista");
}
function goToExport() {
  click("Continuar");
  click("Exportar lista");
}

test("destination and export preserve order, verify progress and do not claim a Spotify playlist", () => {
  start();
  click(/Subir canción 2/);
  click("Continuar");
  expect(screen.getByRole("heading", { name: "Elegir destino" })).toBeTruthy();
  expect(screen.getByText("Crear en Spotify")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Crear en Spotify" })).toBeNull();
  click("Exportar lista");
  expect(screen.getByText("Finalizar").getAttribute("aria-current")).toBe(
    "step",
  );
  click("Descargar TXT");
  expect(requestDownload).toHaveBeenCalledWith({
    name: "playlist-forge.txt",
    type: "text/plain;charset=utf-8",
    content: "Otra\nA - Tema",
  });
  expect(screen.getByRole("status").textContent).toContain(
    "Descarga TXT solicitada",
  );
  click("Descargar CSV");
  expect(vi.mocked(requestDownload).mock.calls[1][0].name).toBe(
    "playlist-forge.csv",
  );
  click("Atrás");
  click("Atrás");
  const list = screen.getByRole("list", { name: "Canciones de la lista" });
  expect(
    within(list)
      .getAllByRole("listitem")
      .map((item) => item.querySelector("strong")?.textContent),
  ).toEqual(["Otra", "Tema"]);
});

test("reports clipboard success only after resolution, and prevents repeated commands while copying", async () => {
  let finish: () => void = () => undefined;
  vi.mocked(writeClipboard).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  start();
  goToExport();
  click("Copiar lista");
  expect(screen.getByRole("status").textContent).toBe("Copiando lista…");
  expect(
    (screen.getByRole("button", { name: "Descargar CSV" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  await act(async () => {
    finish();
  });
  expect(screen.getByRole("status").textContent).toContain("Lista copiada");
  expect(writeClipboard).toHaveBeenCalledWith("A - Tema\nOtra");
});

test("clipboard denial shows selected manual text; download error preserves the draft", async () => {
  vi.mocked(writeClipboard).mockRejectedValue(new Error("denied"));
  vi.mocked(requestDownload).mockImplementation(() => {
    throw new Error("unavailable");
  });
  start();
  goToExport();
  click("Descargar TXT");
  expect(screen.getByRole("alert").textContent).toContain("No se pudo iniciar");
  click("Copiar lista");
  const fallback = (await screen.findByRole("textbox", {
    name: "Texto de la lista",
  })) as HTMLTextAreaElement;
  expect(fallback.value).toBe("A - Tema\nOtra");
  expect(fallback.readOnly).toBe(true);
  // The fallback is rendered before its focus/selection effect finishes.
  await waitFor(() => {
    expect(document.activeElement).toBe(fallback);
    expect(fallback.selectionEnd).toBe(fallback.value.length);
  });
});

test("manual links are only anchors, use safe origin and new-tab protection", () => {
  start("Grupo - Tema /?#\n" + "A".repeat(513));
  goToExport();
  fireEvent.click(screen.getByText("Buscar canciones manualmente en Spotify"));
  const link = screen.getByRole("link", {
    name: /Buscar en Spotify .* canción 1/,
  });
  expect(link.getAttribute("href")).toBe(
    "https://open.spotify.com/search/Grupo%20Tema%20%2F%3F%23",
  );
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(
    screen.getByText("Consulta demasiado larga o no válida."),
  ).toBeTruthy();
});

test("new list asks before clearing, cancelling preserves it, and empty list cannot continue", () => {
  start();
  goToExport();
  click("Crear otra lista");
  expect(
    screen.getByRole("heading", { name: "¿Crear otra lista?" }),
  ).toBeTruthy();
  click("Cancelar");
  expect(screen.getByRole("heading", { name: "Exportar lista" })).toBeTruthy();
  expect(document.activeElement?.textContent).toBe("Crear otra lista");
  click("Crear otra lista");
  click("Confirmar nueva lista");
  expect(
    (
      screen.getByRole("textbox", {
        name: "Lista de canciones",
      }) as HTMLTextAreaElement
    ).value,
  ).toBe("");
  fireEvent.change(
    screen.getByRole("textbox", { name: "Lista de canciones" }),
    { target: { value: "A - B" } },
  );
  click("Revisar lista");
  click("Vaciar lista");
  click("Vaciar lista");
  expect(
    (screen.getByRole("button", { name: "Continuar" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});
