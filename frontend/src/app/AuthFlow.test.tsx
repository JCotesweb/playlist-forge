import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { SpotifyAuth } from "../features/auth/spotifyAuth";
import { LOCAL_REDIRECT } from "../features/auth/pkce";
import type { PlaylistDraft } from "../domain/track";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
const draft: PlaylistDraft = {
  id: "draft",
  name: "",
  visibility: "private",
  currentStep: "destination",
  revision: 1,
  tracks: [{ id: "one", title: "Tema", source: "manual" }],
};
const config = { clientId: "a".repeat(32), redirectUri: LOCAL_REDIRECT };
const token = {
  access_token: "fake",
  refresh_token: "fake-r",
  scope: "playlist-modify-private playlist-read-private",
  token_type: "Bearer",
  expires_in: 3600,
};

test("restored draft, verified access and disconnect are translated without storing tokens", async () => {
  const request = vi.fn<typeof fetch>();
  request
    .mockResolvedValueOnce(new Response(JSON.stringify(token)))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "test", display_name: "<img>" })),
    );
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  render(<App auth={auth} restoredDraft={draft} />);
  expect(screen.getByText("1 canción preparada.")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Conectar con Spotify" }),
  ).toBeTruthy();
  await act(async () => {
    await auth.resume({ code: "fake", verifier: "v".repeat(43) });
  });
  expect(screen.getByText("Acceso a Spotify verificado — <img>")).toBeTruthy();
  expect(document.querySelector("img")).toBeNull();
  expect(
    (
      screen.getByRole("button", {
        name: "Conectar con Spotify",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(screen.getByRole("combobox", { name: "Idioma" }), {
    target: { value: "en" },
  });
  expect(screen.getByText("Spotify access verified — <img>")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Disconnect Spotify" }));
  expect(
    (
      screen.getByRole("button", {
        name: "Connect to Spotify",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  expect(sessionStorage.length).toBe(0);
});

test("error leaves export available and can be dismissed", async () => {
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request: vi.fn(),
    now: Date.now,
  });
  render(<App auth={auth} restoredDraft={draft} />);
  await act(async () => {
    await auth.resume({ error: "denied" });
  });
  expect(screen.getByRole("alert").textContent).toContain("No se concedió");
  expect(
    (
      screen.getByRole("button", {
        name: "Exportar lista",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar conexión" }));
  expect(screen.queryByRole("alert")).toBeNull();
});
