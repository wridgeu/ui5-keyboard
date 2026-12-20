import { test, expect, type Page } from "@playwright/test";
import { appControl, demoAppTile, FLP_PAGE, home, navigateInApp } from "./flp-helpers.js";

const keyboard = (page: Page) => appControl(page, "kioskI18nExtensibility--i18nKeyboard");

async function openAppTile(page: Page): Promise<void> {
  await demoAppTile(page).click({ timeout: 30_000 });
  await expect(appControl(page, "main--mainPage")).toBeVisible({ timeout: 30_000 });
}

async function navigateToI18nPage(page: Page): Promise<void> {
  await navigateInApp(page, "kiosk/i18n-extensibility");
  await expect(keyboard(page)).toBeVisible({ timeout: 15_000 });
}

async function navigateToFlpHome(page: Page): Promise<void> {
  await home(page).click();
  await demoAppTile(page).waitFor({ timeout: 15_000 });
}

const shiftLabel = (page: Page) => keyboard(page).locator('[data-key="{shift}"] .ui5KioskKey__label');

test("the launchpad uses the SAPUI5 sandbox configuration provider", async ({ page }) => {
  await page.goto(FLP_PAGE);
  await expect(demoAppTile(page)).toBeVisible({ timeout: 30_000 });
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname),
  );
  expect(resources).toContainEqual(expect.stringMatching(/\/sap\/ushell\/sandbox\/SandboxBootTask\.js$/));
  expect(resources).toContainEqual(expect.stringMatching(/\/fioriSandboxAppConfig\.json$/));
  expect(resources).not.toContainEqual(expect.stringMatching(/\/sap\/ushell\/bootstrap\/sandbox2?\.js$/));
});

test("restores default labels after leaving and re-entering via tile click", async ({ page }) => {
  await page.goto(FLP_PAGE);
  await openAppTile(page);
  await navigateToI18nPage(page);
  await expect(keyboard(page)).toHaveAttribute("aria-label", "Virtual Keyboard");
  await expect(shiftLabel(page)).toHaveText("Shift");

  await page.getByRole("option", { name: "French" }).click();
  await expect(keyboard(page)).toHaveAttribute("aria-label", "Clavier virtuel");
  await expect(shiftLabel(page)).toHaveText("Maj");

  await navigateToFlpHome(page);
  await openAppTile(page);
  await navigateToI18nPage(page);
  await expect(keyboard(page)).toHaveAttribute("aria-label", "Virtual Keyboard");
  await expect(shiftLabel(page)).toHaveText("Shift");
});

test("controller-built controls keep their stable ids across app exit and re-entry", async ({ page }) => {
  await page.goto(FLP_PAGE);

  for (let entry = 0; entry < 2; entry++) {
    await openAppTile(page);
    await navigateInApp(page, "kiosk/component");
    await page.getByRole("button", { name: "Show Keyboard" }).click();
    await expect(appControl(page, "kioskComponent--componentKeyboard")).toBeVisible();

    await navigateInApp(page, "kiosk/popover");
    await page.getByTitle("Open keyboard for Full Name (generous height)").click();
    await expect(appControl(page, "kioskPopover--popoverA")).toBeVisible();
    await expect(appControl(page, "kioskPopover--popoverKeyboardA")).toHaveAttribute(
      "aria-label",
      "Virtual Keyboard (generous)",
    );
    await page.keyboard.press("Escape");

    await navigateToFlpHome(page);
  }
});
