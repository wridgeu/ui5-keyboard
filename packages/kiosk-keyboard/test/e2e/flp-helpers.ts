import type { Page } from "@playwright/test";

export const FLP_PAGE = "/flp.html";
export const home = (page: Page) => page.getByRole("link", { name: "Launchpad Sandbox" });
export const demoAppTile = (page: Page) => page.getByRole("link", { name: /UI5 Keyboard Libraries Demo/ });

// The shell chooses the component prefix. The app supplies stable view and control IDs.
export const appControl = (page: Page, id: string) => page.locator(`[id$="---${id}"]`);

const appHash = (route: string) => `DemoApp-display&/${route}`;
export const appRoute = (route: string, keepAlive = false) =>
  `${FLP_PAGE}${keepAlive ? "?sap-keep-alive=true" : ""}#${appHash(route)}`;

/** Route inside a running app without reloading the shell or using private ushell globals. */
export async function navigateInApp(page: Page, route: string): Promise<void> {
  await page.evaluate((hash) => {
    location.hash = hash;
  }, appHash(route));
}
