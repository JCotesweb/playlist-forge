import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("loads the compiled shell at the GitHub Pages base path", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Playlist Forge" }),
  ).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("imports and reviews text without losing the source when going back", async ({
  page,
}) => {
  await page.goto("./");
  const input = page.getByRole("textbox", { name: "Lista de canciones" });
  const button = page.getByRole("button", { name: "Revisar lista" });
  await button.click();
  await expect(page.getByRole("alert")).toContainText(
    "Introduce al menos una canción",
  );
  const raw = "Artista A - Primera\nSolo título\nArtista A - Primera";
  await input.fill(raw);
  await button.click();
  await expect(page.getByRole("status")).toHaveText("3 canciones en la lista.");
  const region = page.getByRole("region", { name: "Revisar lista" });
  const items = region.getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(1)).toContainText("Solo título");
  await expect(
    page.getByRole("heading", { name: "Revisar lista" }),
  ).toBeFocused();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(input).toHaveValue(raw);
  await expect(input).toBeFocused();
});

test("import screen reflows at 320 CSS pixels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await expect(
    page.getByRole("button", { name: "Revisar lista" }),
  ).toBeVisible();
});

test("edits and sorts tracks and removes duplicates only with confirmation", async ({
  page,
}) => {
  await page.goto("./");
  await page
    .getByRole("textbox", { name: "Lista de canciones" })
    .fill("A - Primera\nB - Segunda\na - primera");
  await page.getByRole("button", { name: "Revisar lista" }).click();
  const list = page.getByRole("list", { name: "Canciones de la lista" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await page.getByRole("button", { name: /Editar canción 2/ }).click();
  await page.getByRole("textbox", { name: "Título" }).fill("Editada");
  await page.getByRole("button", { name: "Guardar canción" }).click();
  await page.getByRole("button", { name: /Subir canción 2/ }).click();
  await expect(list.getByRole("listitem").first()).toContainText("Editada");
  await page.getByRole("button", { name: "Revisar duplicados (1)" }).click();
  await expect(page.getByRole("checkbox").nth(1)).not.toBeChecked();
  await page.getByRole("checkbox").nth(1).check();
  await page.getByRole("button", { name: "Revisar eliminación (1)" }).click();
  await expect(page.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await page.getByRole("button", { name: "Eliminar seleccionadas" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Atrás" }).click();
  await page.getByRole("button", { name: "Revisar lista" }).click();
  await expect(list.getByRole("listitem").first()).toContainText("Editada");
  await expect(list.getByRole("listitem")).toHaveCount(2);
});

test("editor and duplicate selection are accessible without horizontal overflow at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page
    .getByRole("textbox", { name: "Lista de canciones" })
    .fill("A - Tema\nA - Tema");
  await page.getByRole("button", { name: "Revisar lista" }).click();
  await expect(
    page.getByRole("button", { name: "Añadir canción" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Revisar duplicados (1)" }).click();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
});

test("previews CSV, blocks invalid rows and imports a corrected semicolon file", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const input = page.getByLabel("Archivo CSV");
  await expect(
    page.getByRole("link", { name: "Descargar plantilla CSV" }),
  ).toHaveAttribute("href", "/playlist-forge/plantilla.csv");
  await input.setInputFiles({
    name: "invalid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("title,artist\nTema,A\n,B"),
  });
  await expect(page.getByRole("alert")).toContainText("Registro 3");
  await expect(
    page.getByRole("button", { name: "Confirmar importación" }),
  ).toBeDisabled();
  await input.setInputFiles({
    name: "valid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      'artist;title;album;version\nA;"Tema; parte 2";Disco;Directo\n;Otro;;',
    ),
  });
  await expect(page.getByRole("status")).toHaveText("2 canciones válidas.");
  await expect(
    page
      .getByRole("list", { name: "Canciones válidas del CSV" })
      .getByRole("listitem"),
  ).toHaveCount(2);
  await page.getByRole("button", { name: "Confirmar importación" }).click();
  const list = page.getByRole("list", { name: "Canciones de la lista" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText(
    "Tema; parte 2",
  );
  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(page.getByRole("status")).toHaveText("2 canciones válidas.");
});

test("CSV preview has no horizontal overflow at 320 px and passes automated accessibility checks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  await page.getByLabel("Archivo CSV").setInputFiles({
    name: "lista.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("title\nTema"),
  });
  await expect(page.getByRole("status")).toHaveText("1 canción válida.");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("downloads real CSV and TXT files in draft order", async ({ page }) => {
  await page.goto("./");
  await page
    .getByRole("textbox", { name: "Lista de canciones" })
    .fill("A - Tema\nOtra\n=1+1");
  await page.getByRole("button", { name: "Revisar lista" }).click();
  await page.getByRole("button", { name: /Subir canción 2/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Exportar lista" }).click();
  const csvEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar CSV" }).click();
  const csv = await csvEvent;
  expect(csv.suggestedFilename()).toBe("playlist-forge.csv");
  const csvContent = await readFile(await csv.path(), "utf8");
  expect(csvContent).toBe(
    '\uFEFF"artist","title","album","version"\r\n"","Otra","",""\r\n"A","Tema","",""\r\n"","\'=1+1","",""',
  );
  await expect(page.getByRole("status")).toContainText(
    "Descarga CSV solicitada",
  );
  const txtEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar TXT" }).click();
  const txt = await txtEvent;
  expect(txt.suggestedFilename()).toBe("playlist-forge.txt");
  expect(await readFile(await txt.path(), "utf8")).toBe("Otra\nA - Tema\n=1+1");
  await page.getByRole("button", { name: "Atrás" }).click();
  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(
    page
      .getByRole("list", { name: "Canciones de la lista" })
      .getByRole("listitem")
      .first(),
  ).toContainText("Otra");
});

test("export fallback, manual Spotify links and cancellation work at 320 px", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("denied for test");
        },
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page
    .getByRole("textbox", { name: "Lista de canciones" })
    .fill("Grupo - Tema /?#");
  await page.getByRole("button", { name: "Revisar lista" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Exportar lista" }).click();
  await page.getByRole("button", { name: "Copiar lista" }).click();
  await expect(page.getByRole("alert")).toContainText("manualmente");
  await expect(
    page.getByRole("textbox", { name: "Texto de la lista" }),
  ).toHaveValue("Grupo - Tema /?#");
  await page.getByText("Buscar canciones manualmente en Spotify").click();
  const link = page.getByRole("link", {
    name: /Buscar en Spotify .* canción 1/,
  });
  await expect(link).toHaveAttribute(
    "href",
    "https://open.spotify.com/search/Grupo%20Tema%20%2F%3F%23",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.getByRole("button", { name: "Crear otra lista" }).click();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    page.getByRole("heading", { name: "Exportar lista" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Crear otra lista" }).click();
  await page.getByRole("button", { name: "Confirmar nueva lista" }).click();
  await expect(
    page.getByRole("textbox", { name: "Lista de canciones" }),
  ).toHaveValue("");
});

test("preferences follow the browser, support overrides and persist only the settings", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "es");
  await expect(root).toHaveAttribute("data-theme", "system");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page
    .getByRole("combobox", { name: "Tema", exact: true })
    .selectOption("light");
  await expect(root).toHaveCSS("color-scheme", "light");
  await page
    .getByRole("combobox", { name: "Idioma", exact: true })
    .selectOption("en");
  await expect(root).toHaveAttribute("lang", "en");
  await page.getByLabel("Song list").fill("A - Tema");
  await page.getByRole("button", { name: "Review list" }).click();
  await expect(page.getByRole("status")).toHaveText("1 song in the list.");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("es");
  await expect(page.getByRole("status")).toHaveText("1 canción en la lista.");
  await expect(
    page
      .getByRole("list", { name: "Canciones de la lista" })
      .getByText("Tema", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Tema", exact: true })
    .selectOption("dark");
  await expect(root).toHaveCSS("color-scheme", "dark");
  const stored = await page.evaluate(() => ({
    keys: Object.keys(localStorage),
    value: JSON.parse(localStorage.getItem("playlist-forge.preferences.v1")!),
  }));
  expect(stored).toEqual({
    keys: ["playlist-forge.preferences.v1"],
    value: { language: "es", theme: "dark" },
  });
  // Confirm the draft is discarded explicitly before reloading.
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Exportar lista" }).click();
  await page.getByRole("button", { name: "Crear otra lista" }).click();
  await page.getByRole("button", { name: "Confirmar nueva lista" }).click();
  await page.reload();
  await expect(page.getByLabel("Lista de canciones")).toHaveValue("");
  await expect(
    page.getByRole("combobox", { name: "Idioma", exact: true }),
  ).toHaveValue("es");
  await expect(
    page.getByRole("combobox", { name: "Tema", exact: true }),
  ).toHaveValue("dark");
  await page
    .getByRole("combobox", { name: "Tema", exact: true })
    .selectOption("system");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("color-scheme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page
    .getByRole("combobox", { name: "Idioma", exact: true })
    .selectOption("auto");
  await expect(root).toHaveAttribute("lang", "es");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("Spanish and English, light and dark pass automated accessibility checks at 320 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  for (const language of ["es", "en"]) {
    await page.locator("#language-preference").selectOption(language);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    for (const theme of ["light", "dark"]) {
      await page.locator("#theme-preference").selectOption(theme);
      await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        ),
      ).toBe(false);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      expect(result.violations).toEqual([]);
    }
  }
});

test("brand assets and bilingual help are local, accessible and preserve the draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const external: string[] = [];
  await page.route("https://**/*", (route) => {
    external.push(route.request().url());
    return route.abort();
  });
  await page.goto("./");
  const input = page.getByRole("textbox", { name: "Lista de canciones" });
  await input.fill("A - Tema");
  const summary = page.locator(".help-panel summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Datos y privacidad" }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const faces = await Promise.all([
        document.fonts.load("400 16px Inter"),
        document.fonts.load("700 16px Inter"),
        document.fonts.load('700 24px "Barlow Condensed"'),
      ]);
      return faces.every(
        (group) =>
          group.length > 0 && group.every((face) => face.status === "loaded"),
      );
    }),
  ).toBe(true);
  const favicon = await page.locator('link[rel="icon"]').getAttribute("href");
  expect(favicon).toBe("/playlist-forge/favicon.svg");
  expect(
    (await page.request.get(new URL(favicon!, page.url()).href)).ok(),
  ).toBe(true);
  for (const language of ["es", "en"]) {
    await page.locator("#language-preference").selectOption(language);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(
      page.getByRole("heading", {
        name: language === "es" ? "Datos y privacidad" : "Data and privacy",
      }),
    ).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await page.locator("#theme-preference").selectOption(theme);
      await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      expect(result.violations).toEqual([]);
    }
  }
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Data and privacy" }),
  ).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Song list" })).toHaveValue(
    "A - Tema",
  );
  expect(external).toEqual([]);
});
