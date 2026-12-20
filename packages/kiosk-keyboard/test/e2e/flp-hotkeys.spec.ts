import { test, expect, type Locator, type Page } from "@playwright/test";
import { appControl, appRoute, demoAppTile, FLP_PAGE, home, navigateInApp } from "./flp-helpers.js";
import type DemoComponent from "../../../demo-app/webapp/Component";

async function extendDemoManifest(page: Page, extra: Record<string, unknown>) {
  await page.route("**/manifest.json*", async (request) => {
    const response = await request.fetch();
    if (!response.ok()) return request.fulfill({ response });
    const manifest: typeof import("../../../demo-app/webapp/manifest.json") = await response.json();
    if (manifest["sap.app"]?.id === "demo.hotkeys") Object.assign(manifest["sap.ui5"], extra);
    return request.fulfill({ response, json: manifest });
  });
}

/** Keep the real component and manager in the page. Only test bindings are installed here. */
async function demoOwner(locator: Locator) {
  await locator.waitFor({ timeout: 30_000 });
  return locator.evaluateHandle((element) => {
    const ElementModule = sap.ui.require("sap/ui/core/Element") as typeof import("sap/ui/core/Element").default;
    const Component = sap.ui.require("sap/ui/core/Component") as typeof import("sap/ui/core/Component").default;
    const viewControl = ElementModule.closestTo(element as HTMLElement)!;
    // SAFETY: the locator names a rendered control owned by demo.hotkeys.Component.
    const component = Component.getOwnerComponentFor(viewControl) as DemoComponent;
    return { element, viewControl, component, manager: component.getHotkeyManager() };
  });
}

async function sequences(page: Page) {
  await page.goto(appRoute("hotkeys/sequences"));
  const app = appControl(page, "hotkeysSequences--sequencePage");
  const back = appControl(page, "hotkeysSequences--sequencePage-navButton");
  const action = appControl(page, "hotkeysSequences--sequenceAction");
  const owner = await demoOwner(app);
  const lastAction = () => owner.evaluate(({ component }) => component.getModel("state")!.getProperty("/lastAction"));
  await expect(action).toContainText("None");
  return { app, back, action, owner, lastAction };
}

test("a standalone component can receive keys with focus on the document body", async ({ page }) => {
  await page.goto("/index.html#/hotkeys/sequences");
  const action = appControl(page, "hotkeysSequences--sequenceAction");
  const back = appControl(page, "hotkeysSequences--sequencePage-navButton");
  await expect(action).toContainText("None", { timeout: 30_000 });
  await back.focus();
  await back.blur();
  await expect(page.locator("body")).toBeFocused();
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  await expect(action).toContainText("Sequence: G I");
});

test("the foreground app can Save immediately after tile entry", async ({ page }) => {
  await page.goto(FLP_PAGE);
  await demoAppTile(page).click({ timeout: 30_000 });
  const owner = await demoOwner(appControl(page, "main--mainPage"));
  await expect(page.locator("body")).toBeFocused();
  const lastAction = () => owner.evaluate(({ component }) => component.getModel("state")!.getProperty("/lastAction"));
  expect(await lastAction()).toBe("None");
  await page.keyboard.press("Control+s");
  expect(await lastAction()).toBe("Save (__global__)");
});

test("lost focus only falls back to the last active app, never to a shell interaction", async ({ page }) => {
  const { back, action, lastAction } = await sequences(page);
  const logo = home(page);
  await back.focus();
  await logo.focus();
  await logo.blur();
  await expect(page.locator("body")).toBeFocused();
  await page.keyboard.press("Control+s");
  expect(await lastAction()).toBe("None");
  await back.focus();
  await back.blur();
  await expect(page.locator("body")).toBeFocused();
  await page.keyboard.press("Control+s");
  await expect(action).toContainText("Save (__global__)");
});

test("shell focus stays outside the app and its own toast does not block the next action", async ({ page }) => {
  const { back, action, lastAction } = await sequences(page);
  const logo = home(page);
  await logo.focus();
  await expect(logo).toBeFocused();
  await page.keyboard.press("Control+s");
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  expect(await lastAction()).toBe("None");

  await back.focus();
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  await expect(action).toContainText("Sequence: G I");
  const toast = page.getByText("Sequence G I fired", { exact: true });
  await expect(toast).toBeVisible();
  await page.keyboard.press("Control+s");
  await expect(action).toContainText("Save (__global__)");
  await expect(toast).toBeVisible();
  await page.keyboard.press("g");
  await page.keyboard.press("s");
  await expect(action).toContainText("Sequence: G S");
});

test("Ctrl+F1 opens launchpad shortcuts without also running the app command", async ({ page }) => {
  const { app, back, owner } = await sequences(page);
  await owner.evaluate(({ manager, element }) => {
    for (const key of ["Ctrl+F1", "F8"]) {
      manager.register(key, () => element.setAttribute("data-app-command", key), { suppressInPopups: false });
    }
  });
  await back.focus();
  await page.keyboard.press("Control+F1");
  const name = /Keyboard Shortcuts/i;
  const glossary = page.getByRole("dialog", { name }).or(page.getByRole("alertdialog", { name }));
  await expect(glossary).toBeVisible();
  expect(await app.getAttribute("data-app-command")).toBeNull();
  await page.keyboard.press("Escape");
  await expect(glossary).toBeHidden();
  await back.focus();
  await page.keyboard.press("F8");
  await expect(app).toHaveAttribute("data-app-command", "F8");
});

test("native Alt+H focuses the FLP logo unless that binding explicitly overrides it", async ({ page }) => {
  const { app, back, owner } = await sequences(page);
  const bind = (overrideNative: boolean) =>
    owner.evaluateHandle(
      ({ manager, element }, override) =>
        manager.register(
          "Alt+H",
          () => {
            element.setAttribute("data-app-shortcut", override ? "override" : "ordinary");
          },
          { overrideNative: override },
        ),
      overrideNative,
    );
  const ordinary = await bind(false);
  await back.focus();
  await page.keyboard.press("Alt+h");
  await expect(home(page)).toBeFocused();
  expect(await app.getAttribute("data-app-shortcut")).toBeNull();

  await ordinary.evaluate((handle) => handle.unregister());
  await bind(true);
  await back.focus();
  await page.keyboard.press("Alt+h");
  await expect(app).toHaveAttribute("data-app-shortcut", "override");
  await expect(back).toBeFocused();
});

test("a real UI5 CommandExecution owns Save unless an explicit app override applies", async ({ page }) => {
  // Supply an actual manifest command without shipping a second Save in the demo.
  await extendDemoManifest(page, { commands: { testSave: { shortcut: "Ctrl+S" } } });
  const { app, back, owner, action, lastAction } = await sequences(page);
  const command = await owner.evaluateHandle(async ({ viewControl, element }) => {
    const CommandExecution = await new Promise<typeof import("sap/ui/core/CommandExecution").default>(
      (resolve, reject) => {
        sap.ui.require(["sap/ui/core/CommandExecution"], resolve, reject);
      },
    );
    const execution = new CommandExecution();
    execution.setProperty("command", "testSave");
    let executions = 0;
    execution.attachExecute(() => element.setAttribute("data-ui5-command", String(++executions)));
    viewControl.addDependent(execution);
    return execution;
  });
  await back.focus();
  await page.keyboard.press("Control+s");
  await expect(app).toHaveAttribute("data-ui5-command", "1");
  expect(await lastAction()).toBe("None");

  const override = await owner.evaluateHandle(({ manager, element }) =>
    manager.register(
      "Ctrl+S",
      () => {
        element.setAttribute("data-override", "executed");
      },
      { target: element, overrideNative: true },
    ),
  );
  await back.focus();
  await page.keyboard.press("Control+s");
  await expect(app).toHaveAttribute("data-override", "executed");
  await override.evaluate((handle) => handle.unregister());
  await expect(app).toHaveAttribute("data-ui5-command", "1");
  await back.focus();
  await page.keyboard.press("Control+s");
  await expect(app).toHaveAttribute("data-ui5-command", "2");
  expect(await lastAction()).toBe("None");

  await command.evaluate((c) => c.destroy());
  await command.dispose();
  await back.focus();
  await page.keyboard.press("Control+s");
  await expect(action).toContainText("Save (__global__)");
});

test("suspend clears held keys and sequence progress, repeated restore keeps one handler", async ({ page }) => {
  const { back, owner, lastAction } = await sequences(page);
  const held = () => owner.evaluate(({ manager }) => manager.getKeyStateTracker().getHeldKeys());
  await back.focus();
  await page.keyboard.down("g");
  expect(await held()).toContain("g");
  await owner.evaluate(({ component }) => component.suspend());
  expect(await held()).toEqual([]);
  await page.keyboard.up("g");
  await page.keyboard.down("j");
  expect(await held()).toEqual([]);
  await page.keyboard.up("j");
  await owner.evaluate(({ component, manager, element }) => {
    let n = 0;
    manager.register("J", () => element.setAttribute("data-executions", String(++n)));
    component.restore();
    component.restore();
  });
  await page.keyboard.press("i");
  expect(await lastAction()).toBe("None");
  await page.keyboard.press("j");
  expect(await owner.evaluate(({ element }) => element.getAttribute("data-executions"))).toBe("1");
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  expect(await lastAction()).toBe("Sequence: G I");
});

for (const mode of ["exit", "suspend", "deactivate"]) {
  test(`FLP navigation uses ${mode} and leaves only the current app listening`, async ({ page }) => {
    if (mode === "deactivate") await extendDemoManifest(page, { keepAlive: { supported: true } });
    const keepAlive = mode !== "exit";
    const url = appRoute("hotkeys/sequences", keepAlive);
    // Keep old preview bookmarks working, including shell parameters and app routes.
    await page.goto(`/test${url}`);
    await expect(page).toHaveURL(url);
    const app = appControl(page, "hotkeysSequences--sequencePage");
    const back = appControl(page, "hotkeysSequences--sequencePage-navButton");
    const owner = await demoOwner(app);
    const state = () =>
      owner.evaluate(({ component, manager }) => ({ destroyed: component.isDestroyed(), active: manager.isActive() }));
    const counter = await owner.evaluateHandle(({ manager, component }) => {
      const result = { calls: 0, hooks: [] as string[] };
      // Check the contract the shell actually chose. Both paths toggle the
      // same manager flag, so observing that flag alone cannot tell them apart.
      for (const hook of ["suspend", "restore", "onActivate", "onDeactivate"] as const) {
        const run = component[hook].bind(component);
        component[hook] = () => {
          result.hooks.push(hook);
          run();
        };
      }
      manager.register("J", () => result.calls++);
      return result;
    });
    await back.focus();
    await page.keyboard.press("j");
    expect(await counter.evaluate((result) => result.calls)).toBe(1);
    await home(page).click();
    const tile = demoAppTile(page);
    await tile.waitFor({ timeout: 15_000 });
    await expect.poll(state).toEqual({ destroyed: !keepAlive, active: false });
    await home(page).focus();
    await page.keyboard.press("j");
    expect(await counter.evaluate((result) => result.calls)).toBe(1);
    // FLP treats a deep link from Home as a bookmark and destroys a retained
    // app. Return through the tile first so this exercises actual restoration.
    await tile.click();
    await page.waitForURL(/#DemoApp-display/);
    await expect.poll(state).toEqual({ destroyed: !keepAlive, active: keepAlive });
    const hooks =
      mode === "deactivate" ? ["onDeactivate", "onActivate"] : mode === "suspend" ? ["suspend", "restore"] : [];
    expect(await counter.evaluate((result) => result.hooks)).toEqual(hooks);
    await navigateInApp(page, "hotkeys/sequences");
    await back.waitFor({ timeout: 15_000 });
    await back.focus();
    await page.keyboard.press("j");
    expect(await counter.evaluate((result) => result.calls)).toBe(keepAlive ? 2 : 1);
    await page.keyboard.press("Control+s");
    await expect(appControl(page, "hotkeysSequences--sequenceAction")).toContainText("Save (__global__)");
  });
}

test("a static-area dialog belongs only to its component and retains native activation and Escape", async ({
  page,
}) => {
  const { owner, lastAction } = await sequences(page);
  const result = await owner.evaluateHandle(async ({ manager, viewControl }) => {
    type DialogModules = [typeof import("sap/m/Dialog").default, typeof import("sap/m/Button").default];
    const [Dialog, Button] = await new Promise<DialogModules>((resolve, reject) => {
      sap.ui.require(["sap/m/Dialog", "sap/m/Button"], (...modules: DialogModules) => resolve(modules), reject);
    });
    const calls: string[] = [];
    for (const key of ["J", "Enter", "Escape"])
      manager.register(key, () => calls.push(key), { suppressInPopups: false });
    const recorder = manager.createRecorder({ onRecord: () => calls.push("recorded") });
    const open = (owned: boolean, text = "Dialog action") => {
      const button = new Button({ text, press: () => calls.push("native button") });
      const dialog = new Dialog({ title: "Ownership check", beginButton: button });
      if (owned) viewControl.addDependent(dialog);
      dialog.attachAfterClose(() => dialog.destroy());
      dialog.open();
    };
    return { calls, open, recorder };
  });
  for (const owned of [false, true]) {
    await result.evaluate((fixture, isOwned) => fixture.open(isOwned), owned);
    const button = page.getByRole("button", { name: "Dialog action", exact: true });
    await expect(button).toBeVisible();
    await button.focus();
    await page.keyboard.press("Enter");
    if (owned) {
      await result.evaluate((fixture) => fixture.open(true, "Nested action"));
      const nested = page.getByRole("button", { name: "Nested action", exact: true });
      await nested.focus();
      await expect(nested).toBeFocused();
      await result.evaluate(({ recorder }) => recorder.start());
      expect(await result.evaluate(({ recorder }) => recorder.isRecording)).toBe(true);
      await page.keyboard.press("Escape");
      await expect(nested).toBeHidden();
      expect(await result.evaluate(({ recorder }) => recorder.isRecording)).toBe(false);
      await expect(button).toBeVisible();
      await button.focus();
    }
    await page.keyboard.press("j");
    await page.keyboard.press("Control+s");
    expect(await lastAction()).toBe("None");
    await page.keyboard.press("Escape");
    await expect(button).toBeHidden();
    expect(await result.evaluate((fixture) => fixture.calls)).toEqual(
      owned ? ["native button", "native button", "J"] : ["native button"],
    );
  }
});

test("an app menu keeps Save out while allowing a menu action and native Escape", async ({ page }) => {
  const { back, lastAction } = await sequences(page);
  const opener = await demoOwner(back);
  await back.focus();
  await opener.evaluate(async ({ manager, element, viewControl }) => {
    type MenuModules = [typeof import("sap/m/Menu").default, typeof import("sap/m/MenuItem").default];
    const [Menu, MenuItem] = await new Promise<MenuModules>((resolve, reject) => {
      sap.ui.require(["sap/m/Menu", "sap/m/MenuItem"], (...modules: MenuModules) => resolve(modules), reject);
    });
    const menu = new Menu({ items: [new MenuItem({ text: "Menu action" })] });
    viewControl.addDependent(menu);
    const handle = manager.register("F8", () => element.setAttribute("data-menu-action", "executed"), {
      suppressInPopups: false,
    });
    menu.attachClosed(() => handle.unregister());
    // SAFETY: the opener is the rendered navigation button of the sequence page.
    menu.openBy(viewControl as import("sap/m/Button").default, true);
  });
  const menu = page.getByRole("menu").filter({ hasText: "Menu action" });
  await expect(menu).toBeVisible();
  await expect.poll(() => menu.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("F8");
  await expect(back).toHaveAttribute("data-menu-action", "executed");
  await page.keyboard.press("Control+s");
  expect(await lastAction()).toBe("None");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await back.focus();
  await page.keyboard.press("Control+s");
  expect(await lastAction()).toBe("Save (__global__)");
});

test("Save validates the live draft through both button and keyboard without forcing blur", async ({ page }) => {
  await page.goto(appRoute("integration"));
  const input = appControl(page, "integration--comboInput-inner");
  const saved = appControl(page, "integration--savedDraft");
  const saveButton = appControl(page, "integration--saveDraft");
  const owner = await demoOwner(input);
  // A fill alone can edit a moving page before NavContainer applies its initial focus.
  await input.click();
  await input.fill("Draft 1");
  await expect(input).toBeFocused();
  expect(await owner.evaluate(({ component }) => component.getModel("state")!.getProperty("/comboText"))).toBe(
    "Draft 1",
  );
  await page.keyboard.press("Control+s");
  await expect(saved).toHaveText("Draft 1");
  await expect(input).toBeFocused();

  await input.fill("   ");
  await page.keyboard.press("Control+s");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(saved).toHaveText("Draft 1");
  await expect(input).toBeFocused();
  await input.fill("Draft 2");
  await saveButton.click();
  await expect(saved).toHaveText("Draft 2");
  await input.click();
  // UIArea queues field-group entry on a zero-delay timer. An immediate Tab can cancel it.
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
  await input.press("Control+a");
  await input.press("Backspace");
  await expect(input).toHaveValue("");
  await page.keyboard.press("Tab");
  await expect(saveButton).toBeFocused();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(saved).toHaveText("Draft 2");
});

test("the sequence example lets a user turn off character shortcuts and discards a pending prefix", async ({
  page,
}) => {
  const { back, action, lastAction } = await sequences(page);
  const toggle = page.getByRole("checkbox", { name: "Enable letter shortcuts" });
  const hint = page.getByText(/^Waiting for next key/);
  await expect(toggle).toBeChecked();
  await back.focus();
  await page.keyboard.press("g");
  await expect(hint).toBeVisible();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(hint).toBeHidden();
  await toggle.click();
  await page.keyboard.press("i");
  expect(await lastAction()).toBe("None");

  await toggle.click();
  await page.keyboard.press("g");
  await page.keyboard.press("s");
  expect(await lastAction()).toBe("None");
  await toggle.click();
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  await expect(action).toContainText("Sequence: G I");
});

test("Detail and HotkeysTargetBubble detach their router listeners cleanly on FLP exit", async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));

  await page.goto(appRoute("detail"));
  await expect(appControl(page, "detail--recordedShortcutInput")).toBeVisible({ timeout: 30_000 });

  await navigateInApp(page, "hotkeys/target-bubbling");
  const bubbleLog = appControl(page, "hotkeysTargetBubble--bubbleLogList");
  await expect(bubbleLog).toBeVisible({ timeout: 15_000 });

  const tracker = await (
    await demoOwner(bubbleLog)
  ).evaluateHandle(({ component }) => {
    const router = component.getRouter();
    const detached: string[] = [];
    const originalDetach = router.detachRouteMatched.bind(router);
    router.detachRouteMatched = function (fn, listener) {
      const name = (listener as { getMetadata?: () => { getName: () => string } } | undefined)
        ?.getMetadata?.()
        .getName();
      detached.push(name ?? String(listener));
      return originalDetach(fn, listener);
    };
    // Simulate a component that has already dropped its router before child views run onExit.
    component.getRouter = () => undefined as never;
    return { detached };
  });

  await home(page).click();
  await expect(demoAppTile(page)).toBeVisible({ timeout: 15_000 });

  expect(pageErrors).toEqual([]);
  const detached = await tracker.evaluate((state) => state.detached);
  expect(detached).toContain("demo.hotkeys.controller.Detail");
  expect(detached).toContain("demo.hotkeys.controller.HotkeysTargetBubble");
});
