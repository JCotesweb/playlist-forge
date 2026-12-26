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
  await expect(page.getByRole("status")).toHaveText("3 canciones importadas.");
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
