import type Control from "sap/ui/core/Control";
import InstanceManager from "sap/m/InstanceManager";
import Popup from "sap/ui/core/Popup";
import { hasOpenPopup } from "ui5/hotkeys/internal/runtime";
import { createHotkeyManager, destroyHotkeyManager, fireKey, stubOptionalModule } from "./test-helpers";

QUnit.module("Dialog & Fragment Scopes", {
  beforeEach() {
    destroyHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

QUnit.test("Nested dialog scopes", (assert) => {
  const manager = createHotkeyManager();
  let dialog1Called = false;
  let dialog2Called = false;

  manager.register(
    "Escape",
    () => {
      dialog1Called = true;
    },
    { scope: "dialog1" },
  );
  manager.register(
    "Escape",
    () => {
      dialog2Called = true;
    },
    { scope: "dialog2" },
  );

  // Push nested dialogs
  manager.pushScope("dialog1");
  manager.pushScope("dialog2");
  assert.strictEqual(manager.getActiveScope(), "dialog2");

  fireKey("Escape");
  assert.ok(dialog2Called, "Inner dialog Escape fires");
  assert.notOk(dialog1Called, "Outer dialog Escape does not fire");

  // Pop inner dialog
  dialog2Called = false;
  manager.popScope("dialog2");
  fireKey("Escape");
  assert.ok(dialog1Called, "Outer dialog Escape fires after inner popped");
  assert.notOk(dialog2Called, "Inner dialog Escape does not fire after pop");
});

QUnit.test("Dialog scope with global fallthrough", (assert) => {
  const manager = createHotkeyManager();
  let globalCtrlSCalled = false;

  // Global Ctrl+S - no dialog-scoped version
  manager.register("Ctrl+S", () => {
    globalCtrlSCalled = true;
  });

  // Push dialog scope - no Ctrl+S registered there
  manager.pushScope("myDialog");
  fireKey("s", { ctrlKey: true });
  assert.ok(globalCtrlSCalled, "Global Ctrl+S fires as fallthrough when no dialog-scoped match");
});

QUnit.test("hasOpenPopup reads the open state from sap.m.InstanceManager", (assert) => {
  // Exercises the real probe (not the InstanceManager stub other tests install),
  // with sap.m loaded so the probe resolves the module instead of falling back to false.
  const fakeDialog = { close() {} } as unknown as Control;
  assert.notOk(hasOpenPopup(), "No dialog or popover open");

  InstanceManager.addDialogInstance(fakeDialog);
  try {
    assert.ok(hasOpenPopup(), "An open dialog is reported");
  } finally {
    InstanceManager.removeDialogInstance(fakeDialog);
  }
});

QUnit.test("hasOpenPopup narrows popover suppression to what the policy does not exempt", (assert) => {
  // MessageToast.show registers a bare sap.ui.core.Popup as a popover; mirror that shape.
  const toast = new Popup(document.createElement("div"));
  const interactivePopover = { close() {} } as unknown as Control;
  const exemptToast = (popover: object) => popover !== toast;
  InstanceManager.addPopoverInstance(toast as unknown as Control);
  try {
    assert.ok(hasOpenPopup(), "Without a policy an open toast still suppresses");
    assert.notOk(hasOpenPopup(exemptToast), "An exempted toast alone does not suppress");
    assert.ok(
      hasOpenPopup(() => undefined as unknown as boolean),
      "Only an explicit false exempts a popover",
    );

    InstanceManager.addPopoverInstance(interactivePopover);
    assert.ok(hasOpenPopup(exemptToast), "A popover the policy does not exempt suppresses next to a toast");
  } finally {
    InstanceManager.removePopoverInstance(interactivePopover);
    InstanceManager.removePopoverInstance(toast as unknown as Control);
    toast.destroy();
  }
});

QUnit.test("hasOpenPopup keeps dialogs blocking whatever the popover policy says", (assert) => {
  const fakeDialog = { close() {} } as unknown as Control;
  InstanceManager.addDialogInstance(fakeDialog);
  try {
    assert.ok(
      hasOpenPopup(() => false),
      "An open dialog suppresses even when the policy exempts every popover",
    );
  } finally {
    InstanceManager.removeDialogInstance(fakeDialog);
  }
});

QUnit.test("hasOpenPopup reports no popup when sap.m is not loaded, policy or not", (assert) => {
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/m/InstanceManager", undefined);
    assert.notOk(
      hasOpenPopup(() => true),
      "Absent sap.m means no popup",
    );
  } finally {
    sandbox.restore();
  }
});
