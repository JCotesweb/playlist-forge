import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const local = "http://127.0.0.1:5173/playlist-forge/";
const headers = {
  "access-control-allow-origin": "http://127.0.0.1:5173",
  "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
};
const mockToken = {
  access_token: "fake-test-access",
  refresh_token: "fake-test-refresh",
  token_type: "Bearer",
  expires_in: 3600,
  scope: "playlist-modify-private playlist-read-private",
};

async function localPlaylistFlow(
  page: Page,
  context: BrowserContext,
  startsPublic: boolean,
  automaticPrivacy = false,
) {
  let authorize: URL | undefined;
  let exchange = 0;
  let api = 0;
  let searches = 0;
  const playlistId = "P".repeat(22);
  const items: string[] = [];
  let creates = 0;
  let inserts = 0;
  let privacyWrites = 0;
  let isPublic = startsPublic;
  await context.route("https://accounts.spotify.com/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === "/authorize") {
      authorize = url;
      const state = url.searchParams.get("state")!;
      // WebKit cannot fulfill an intercepted request with HTTP 302.
      // A mock authorization page returns to the same callback via navigation.
      const callback =
        local + "?code=fake-code&state=" + encodeURIComponent(state);
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<!doctype html><meta charset="UTF-8"><title>Mock authorization</title><script>window.location.replace(${JSON.stringify(callback)});</script>`,
      });
    }
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    expect(url.pathname).toBe("/api/token");
    const body = new URLSearchParams(req.postData()!);
    expect(body.get("client_id")).toBe("00000000000000000000000000000000");
    expect(body.get("redirect_uri")).toBe(local);
    expect(body.get("code")).toBe("fake-code");
    expect(body.get("code_verifier")).toMatch(/^[a-zA-Z0-9_-]{43}$/);
    expect(body.has("client_secret")).toBe(false);
    exchange++;
    await route.fulfill({
      status: 200,
      headers,
      json: automaticPrivacy
        ? { ...mockToken, scope: mockToken.scope + " playlist-modify-public" }
        : mockToken,
    });
  });
  await context.route("https://api.spotify.com/**", async (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const url = new URL(route.request().url());
    expect(route.request().headers().authorization).toBe(
      "Bearer fake-test-access",
    );
    if (url.pathname === "/v1/search") {
      searches++;
      expect(route.request().method()).toBe("GET");
      expect(url.searchParams.get("type")).toBe("track");
      expect(url.searchParams.get("limit")).toBe("10");
      const first = searches === 1;
      expect(url.searchParams.get("q")).toBe(first ? "Tema A" : "Otra");
      const id = (first ? "a" : "b").repeat(22);
      return route.fulfill({
        status: 200,
        headers,
        json: {
          tracks: {
            items: [
              {
                id,
                uri: "spotify:track:" + id,
                name: first ? "Tema" : "Otra",
                artists: [{ name: "A" }],
                album: { name: "Test album" },
                is_playable: true,
              },
            ],
          },
        },
      });
    }
    if (url.pathname === "/v1/me/playlists") {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({
        name: "Prueba Playlist Forge",
        description: "",
        public: false,
        collaborative: false,
      });
      creates++;
      return route.fulfill({ status: 201, headers, json: { id: playlistId } });
    }
    const playlistPath = "/v1/playlists/" + playlistId;
    if (url.pathname === playlistPath) {
      if (route.request().method() === "PUT") {
        expect(automaticPrivacy).toBe(true);
        expect(isPublic).toBe(true);
        expect(items).toHaveLength(0);
        expect(route.request().postDataJSON()).toEqual({ public: false });
        privacyWrites++;
        isPublic = false;
        return route.fulfill({ status: 200, headers });
      }
      expect(route.request().method()).toBe("GET");
      return route.fulfill({
        status: 200,
        headers,
        json: {
          id: playlistId,
          owner: { id: "fake-id" },
          public: isPublic,
          collaborative: false,
          snapshot_id: "snapshot-" + items.length,
        },
      });
    }
    if (url.pathname === playlistPath + "/items") {
      if (route.request().method() === "POST") {
        expect(isPublic).toBe(false);
        const body = route.request().postDataJSON();
        expect(body).toEqual({ uris: ["spotify:track:" + "a".repeat(22)] });
        items.push(...body.uris);
        inserts++;
        return route.fulfill({
          status: 201,
          headers,
          json: { snapshot_id: "snapshot-" + items.length },
        });
      }
      expect(route.request().method()).toBe("GET");
      return route.fulfill({
        status: 200,
        headers,
        json: {
          offset: 0,
          total: items.length,
          items: items.map((uri) => ({ item: { uri } })),
        },
      });
    }
    expect(url.pathname).toBe("/v1/me");
    api++;
    return route.fulfill({
      status: 200,
      headers,
      json: { id: "fake-id", display_name: "Test account" },
    });
  });
  await page.goto(local);
  await page
    .getByRole("textbox", { name: "Lista de canciones", exact: true })
    .fill("A - Tema\nOtra");
  await page
    .getByRole("button", { name: "Revisar lista", exact: true })
    .click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page
    .getByRole("button", { name: "Conectar con Spotify", exact: true })
    .click();
  await expect(
    page.getByText("Acceso a Spotify verificado — Test account", {
      exact: true,
    }),
  ).toBeVisible();
  expect(authorize?.searchParams.get("scope")).toBe(
    mockToken.scope + " playlist-modify-public",
  );
  expect(authorize?.searchParams.get("code_challenge_method")).toBe("S256");
  expect(exchange).toBe(1);
  expect(api).toBe(1);
  await expect(page).toHaveURL(local);
  expect(
    await page.evaluate(() => ({
      local: localStorage.length,
      session: sessionStorage.length,
    })),
  ).toEqual({ local: 0, session: 0 });
  await expect(
    page.getByText("2 canciones preparadas.", { exact: true }),
  ).toBeVisible();
  expect(searches).toBe(0);
  await page
    .getByRole("button", { name: "Buscar siguiente tanda", exact: true })
    .click();
  await expect(
    page.getByText("Buscadas: 2 de 2. Confirmadas: 1.", { exact: true }),
  ).toBeVisible();
  expect(searches).toBe(2);
  const review = page.locator(".match-list > li").nth(1);
  await expect(
    review.getByText("Requiere revisión", { exact: true }),
  ).toBeVisible();
  await review.getByText("Ver 1 alternativa", { exact: true }).click();
  await review
    .getByRole("button", { name: "Seleccionar canción", exact: true })
    .click();
  await expect(
    page.getByText("Buscadas: 2 de 2. Confirmadas: 2.", { exact: true }),
  ).toBeVisible();
  await review
    .getByRole("button", { name: "Excluir de Spotify", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(review.getByText("Confirmada", { exact: true })).toBeVisible();
  await review
    .getByRole("button", { name: "Excluir de Spotify", exact: true })
    .click();
  await page
    .getByRole("region", { name: "¿Excluir esta canción de Spotify?" })
    .getByRole("button", { name: "Excluir de Spotify", exact: true })
    .click();
  await expect(
    review.getByText("Excluida de Spotify", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Buscadas: 2 de 2. Confirmadas: 1.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => ({
      local: localStorage.length,
      session: sessionStorage.length,
    })),
  ).toEqual({ local: 0, session: 0 });
  expect(creates).toBe(0);
  await page
    .getByRole("textbox", { name: "Nombre de la playlist", exact: true })
    .fill("Prueba Playlist Forge");
  await page
    .getByRole("button", { name: "Revisar creación", exact: true })
    .click();
  expect(creates).toBe(0);
  await page
    .getByRole("button", { name: "Confirmar y crear playlist", exact: true })
    .click();
  if (startsPublic && !automaticPrivacy) {
    await expect(
      page.getByText("Spotify no confirma que la playlist sea privada.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(creates).toBe(1);
    expect(inserts).toBe(0);
    // Simulate the user making the existing playlist private in Spotify.
    isPublic = false;
    await page
      .getByRole("button", { name: "Comprobar playlist de nuevo", exact: true })
      .click();
    await expect(
      page.getByText(
        "Playlist privada y vacía comprobada. Puedes añadir las canciones a esta misma lista.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Spotify no confirma que la playlist sea privada.", {
        exact: true,
      }),
    ).toHaveCount(0);
    expect(inserts).toBe(0);
    await page
      .getByRole("button", {
        name: "Añadir canciones a esta playlist",
        exact: true,
      })
      .click();
  }
  await expect(
    page.getByText("Playlist privada creada y verificada.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Canciones verificadas en orden: 1 de 1.", { exact: true }),
  ).toBeVisible();
  expect(creates).toBe(1);
  expect(inserts).toBe(1);
  expect(privacyWrites).toBe(automaticPrivacy ? 1 : 0);
  expect(items).toEqual(["spotify:track:" + "a".repeat(22)]);
  await expect(
    page.getByRole("link", { name: "Abrir playlist en Spotify", exact: true }),
  ).toHaveAttribute("href", "https://open.spotify.com/playlist/" + playlistId);
  await page
    .getByRole("button", { name: "Desconectar Spotify", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Conectar con Spotify", exact: true }),
  ).toBeEnabled();
}

test("PKCE local flow returns draft, verifies access, and disconnects without storing tokens", async ({
  page,
  context,
}) => {
  await localPlaylistFlow(page, context, false);
});

test("a playlist created as public is recovered only after manual privacy correction", async ({
  page,
  context,
}) => {
  await localPlaylistFlow(page, context, true);
});

test("production build refuses OAuth callback and still allows public export", async ({
  page,
  context,
}) => {
  let requests = 0;
  await context.route("https://accounts.spotify.com/**", (route) => {
    requests++;
    return route.abort();
  });
  await context.route("https://api.spotify.com/**", (route) => {
    requests++;
    return route.abort();
  });
  await page.goto("./?code=fake&state=fake");
  await expect(page.getByRole("alert")).toContainText("No se pudo validar");
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("textbox", { name: "Lista de canciones" }).fill("Tema");
  await page
    .getByRole("button", { name: "Revisar lista", exact: true })
    .click();
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Conectar con Spotify", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Exportar lista", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Buscar siguiente tanda", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Revisar creación", exact: true }),
  ).toHaveCount(0);
  expect(requests).toBe(0);
});

test("public playlist is made private automatically before inserting", async ({
  page,
  context,
}) => {
  await localPlaylistFlow(page, context, true, true);
});
