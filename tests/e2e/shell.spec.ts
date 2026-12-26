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
