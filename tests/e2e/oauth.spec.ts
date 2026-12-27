import { expect, test } from "@playwright/test";

const local = "http://127.0.0.1:5173/playlist-forge/";
const headers = {
  "access-control-allow-origin": "http://127.0.0.1:5173",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
};
const mockToken = {
  access_token: "fake-test-access",
  refresh_token: "fake-test-refresh",
  token_type: "Bearer",
  expires_in: 3600,
  scope: "playlist-modify-private playlist-read-private",
};

test("PKCE local flow returns draft, verifies access, and disconnects without storing tokens", async ({
  page,
  context,
}) => {
  let authorize: URL | undefined;
  let exchange = 0;
  let api = 0;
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
    await route.fulfill({ status: 200, headers, json: mockToken });
  });
  await context.route("https://api.spotify.com/**", async (route) => {
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    expect(new URL(route.request().url()).pathname).toBe("/v1/me");
    expect(route.request().headers().authorization).toBe(
      "Bearer fake-test-access",
    );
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
  expect(authorize?.searchParams.get("scope")).toBe(mockToken.scope);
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
  await page
    .getByRole("button", { name: "Desconectar Spotify", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Conectar con Spotify", exact: true }),
  ).toBeEnabled();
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
  expect(requests).toBe(0);
});
