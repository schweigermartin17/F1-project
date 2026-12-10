import { expect, test } from "@playwright/test";

/**
 * Season Explorer smoke (Phase 8, Constitution X). Asserts the selector shell
 * and the URL-driven interactions. Structural assertions (headings, selectors,
 * URL params) keep it robust against the live Jolpica/OpenF1 data the landing
 * uses — CI runs vitest only, this runs locally / against a preview.
 */
test("season explorer: selectors drive the URL", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("F1 Race Intelligence");

  // The section names the season it shows (spec 021), whichever that is today.
  await expect(page.getByRole("heading", { level: 2, name: /^Saison \d{4}$/ })).toBeVisible();

  // The sticky selector bar with its controls.
  await expect(page.getByLabel("Saison wählen")).toBeVisible();
  await expect(page.getByLabel("Rennen wählen")).toBeVisible();
  await expect(page.getByLabel("Fahrer fokussieren")).toBeVisible();
  await expect(page.getByRole("button", { name: "Qualifying" })).toBeVisible();

  // Session selector writes ?session= and updates the board heading.
  await page.getByRole("button", { name: "Qualifying", exact: true }).click();
  await expect(page).toHaveURL(/session=qualifying/);
  await page.getByRole("button", { name: "FP1", exact: true }).click();
  await expect(page).toHaveURL(/session=fp1/);

  // Driver focus writes ?driver= when a driver is available.
  const focus = page.getByLabel("Fahrer fokussieren");
  const optionCount = await focus.locator("option").count();
  if (optionCount > 1) {
    await focus.selectOption({ index: 1 });
    await expect(page).toHaveURL(/driver=/);
  }
});

test("season explorer: the season is part of the link", async ({ page }) => {
  await page.goto("/");

  // Picking another season writes ?season= and the page follows.
  const season = page.getByLabel("Saison wählen");
  const older = await season.locator("option").nth(1).getAttribute("value");
  await season.selectOption({ index: 1 });
  await expect(page).toHaveURL(new RegExp(`season=${older}`));
  await expect(page.getByRole("heading", { level: 2, name: `Saison ${older}` })).toBeVisible();
  await expect(page).toHaveTitle(new RegExp(`Saison ${older}`));

  // A season that cannot be selected falls back to the default instead of failing.
  await page.goto("/?season=1899");
  await expect(page.getByRole("heading", { level: 2, name: /^Saison \d{4}$/ })).toBeVisible();
});
