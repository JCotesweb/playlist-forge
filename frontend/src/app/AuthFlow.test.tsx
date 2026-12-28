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
  expect(document.querySelector("img:not([alt=Spotify])")).toBeNull();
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

test("search is explicit, retains partial results on a limit and preserves the original public export", async () => {
  const request = vi.fn<typeof fetch>();
  const row = {
    id: "a".repeat(22),
    uri: "spotify:track:" + "a".repeat(22),
    name: "Tema",
    artists: [{ name: "Grupo" }],
    album: { name: "Disco" },
  };
  request
    .mockResolvedValueOnce(new Response(JSON.stringify(token)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "test" })))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ tracks: { items: [row] } })),
    )
    .mockResolvedValueOnce(
      new Response("", { status: 429, headers: { "Retry-After": "120" } }),
    );
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  const two: PlaylistDraft = {
    ...draft,
    tracks: [
      { ...draft.tracks[0], artist: "Grupo" },
      { id: "two", title: "Otra", source: "manual" },
    ],
  };
  render(<App auth={auth} restoredDraft={two} />);
  await act(async () => {
    await auth.resume({ code: "abc", verifier: "v".repeat(43) });
  });
  expect(request).toHaveBeenCalledTimes(2);
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(screen.getByText("Buscadas: 1 de 2. Confirmadas: 1.")).toBeTruthy();
  expect(screen.getByText("Búsqueda interrumpida por error")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain(
    "Límite de peticiones",
  );
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(request).toHaveBeenCalledTimes(4);
  fireEvent.click(screen.getByRole("button", { name: "Exportar lista" }));
  expect(screen.queryByText("Buscar coincidencias")).toBeNull();
  expect(sessionStorage.length).toBe(0);
});

test("cancel search avoids subsequent requests and starts from the pending track", async () => {
  const request = vi.fn<typeof fetch>();
  let resolve!: (response: Response) => void;
  request
    .mockResolvedValueOnce(new Response(JSON.stringify(token)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "test" })))
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  render(
    <App
      auth={auth}
      restoredDraft={{
        ...draft,
        tracks: [
          ...draft.tracks,
          { id: "two", title: "Other", source: "manual" },
        ],
      }}
    />,
  );
  await act(async () => {
    await auth.resume({ code: "abc", verifier: "v".repeat(43) });
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Buscar siguiente tanda" }),
  );
  expect(screen.getByText("Buscando…")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Detener búsqueda" }));
  await act(async () =>
    resolve(new Response(JSON.stringify({ tracks: { items: [] } }))),
  );
  expect(screen.getByText("Buscadas: 0 de 2. Confirmadas: 0.")).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(3);
  request.mockImplementation(
    async () => new Response(JSON.stringify({ tracks: { items: [] } })),
  );
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(screen.getByText("Buscadas: 2 de 2. Confirmadas: 0.")).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(5);
});

test("explicit batches cap requests at 25 without lowering the draft limit", async () => {
  const request = vi.fn<typeof fetch>();
  request
    .mockResolvedValueOnce(new Response(JSON.stringify(token)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "test" })))
    .mockImplementation(
      async () => new Response(JSON.stringify({ tracks: { items: [] } })),
    );
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  render(
    <App
      auth={auth}
      restoredDraft={{
        ...draft,
        tracks: Array.from({ length: 26 }, (_, i) => ({
          id: String(i),
          title: "Song " + i,
          source: "manual" as const,
        })),
      }}
    />,
  );
  await act(async () => {
    await auth.resume({ code: "abc", verifier: "v".repeat(43) });
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(request).toHaveBeenCalledTimes(27);
  expect(screen.getByText("Buscadas: 25 de 26. Confirmadas: 0.")).toBeTruthy();
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(request).toHaveBeenCalledTimes(28);
  expect(screen.getByText("Buscadas: 26 de 26. Confirmadas: 0.")).toBeTruthy();
});

test("manual choice, explicit exclusion, cancellation and restoring a match are independent of the draft", async () => {
  const request = vi.fn<typeof fetch>();
  const row = {
    id: "a".repeat(22),
    uri: "spotify:track:" + "a".repeat(22),
    name: "Tema",
    artists: [{ name: "Grupo" }],
    album: { name: "Disco" },
    explicit: true,
  };
  request
    .mockResolvedValueOnce(new Response(JSON.stringify(token)))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "test" })))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ tracks: { items: [row] } })),
    );
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  render(<App auth={auth} restoredDraft={draft} />);
  await act(async () => {
    await auth.resume({ code: "abc", verifier: "v".repeat(43) });
  });
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  expect(screen.getByText("Requiere revisión")).toBeTruthy();
  fireEvent.click(screen.getByText("Ver 1 alternativa"));
  fireEvent.click(screen.getByRole("button", { name: "Seleccionar canción" }));
  expect(screen.getByText("Buscadas: 1 de 1. Confirmadas: 1.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Excluir de Spotify" }));
  const confirmation = screen.getByRole("region", {
    name: "¿Excluir esta canción de Spotify?",
  });
  fireEvent.click(
    within(confirmation).getByRole("button", { name: "Cancelar" }),
  );
  expect(screen.getByText("Confirmada")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Excluir de Spotify" }));
  fireEvent.click(
    within(
      screen.getByRole("region", { name: "¿Excluir esta canción de Spotify?" }),
    ).getByRole("button", { name: "Excluir de Spotify" }),
  );
  expect(screen.getByText("Excluida de Spotify")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Restaurar coincidencias" }),
  );
  expect(screen.getByText("Requiere revisión")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Desconectar Spotify" }));
  expect(screen.queryByText("Buscar coincidencias")).toBeNull();
  expect(screen.getByText("1 canción preparada.")).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(3);
});

test("playlist creation requires explicit confirmation, omits unresolved songs, verifies privacy and order", async () => {
  const request = vi.fn<typeof fetch>();
  const row = {
    id: "a".repeat(22),
    uri: "spotify:track:" + "a".repeat(22),
    name: "Tema",
    artists: [{ name: "Grupo" }],
    album: { name: "Disco" },
  };
  const id = "P".repeat(22);
  const meta = {
    id,
    owner: { id: "test" },
    public: false,
    collaborative: false,
    snapshot_id: "s",
  };
  const ok = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), { status });
  request
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(ok({ id: "test" }))
    .mockResolvedValueOnce(ok({ tracks: { items: [row] } }))
    .mockResolvedValueOnce(ok({ tracks: { items: [] } }));
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate: vi.fn(),
    request,
    now: Date.now,
  });
  render(
    <App
      auth={auth}
      restoredDraft={{
        ...draft,
        tracks: [
          { ...draft.tracks[0], artist: "Grupo" },
          { id: "two", title: "Otra", source: "manual" },
        ],
      }}
    />,
  );
  await act(async () => {
    await auth.resume({ code: "abc", verifier: "v".repeat(43) });
  });
  expect(
    (
      screen.getByRole("button", {
        name: "Revisar creación",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Buscar siguiente tanda" }),
    );
  });
  fireEvent.change(
    screen.getByRole("textbox", { name: "Nombre de la playlist" }),
    { target: { value: "Prueba Playlist Forge" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Revisar creación" }));
  expect(request).toHaveBeenCalledTimes(4);
  expect(
    screen.getByText(
      "Se creará «Prueba Playlist Forge». Canciones confirmadas: 1, en el orden del borrador. Canciones omitidas: 1. Esta acción escribe en Spotify.",
    ),
  ).toBeTruthy();
  fireEvent.change(
    screen.getByRole("textbox", { name: "Nombre de la playlist" }),
    { target: { value: "Prueba nueva" } },
  );
  expect(screen.getByRole("alert").textContent).toContain("Han cambiado");
  expect(
    (
      screen.getByRole("button", {
        name: "Confirmar y crear playlist",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Revisar creación" }));
  fireEvent.click(
    within(
      screen.getByRole("region", {
        name: "¿Crear playlist privada en Spotify?",
      }),
    ).getByRole("button", { name: "Cancelar" }),
  );
  expect(request).toHaveBeenCalledTimes(4);
  fireEvent.click(screen.getByRole("button", { name: "Revisar creación" }));
  request
    .mockResolvedValueOnce(ok({ id }, 201))
    .mockResolvedValueOnce(ok(meta))
    .mockResolvedValueOnce(ok({ offset: 0, total: 0, items: [] }))
    .mockResolvedValueOnce(ok(meta))
    .mockResolvedValueOnce(ok({ snapshot_id: "snapshot" }, 201))
    .mockResolvedValueOnce(ok(meta))
    .mockResolvedValueOnce(
      ok({ offset: 0, total: 1, items: [{ item: { uri: row.uri } }] }),
    )
    .mockResolvedValueOnce(ok(meta));
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar y crear playlist" }),
    );
  });
  expect(
    screen.getByText("Playlist privada creada y verificada."),
  ).toBeTruthy();
  expect(
    screen.getByText("Canciones verificadas en orden: 1 de 1."),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Abrir playlist en Spotify" })
      .getAttribute("href"),
  ).toBe("https://open.spotify.com/playlist/" + id);
  expect(request).toHaveBeenCalledTimes(12);
  expect(sessionStorage.length).toBe(0);
});
