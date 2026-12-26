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
