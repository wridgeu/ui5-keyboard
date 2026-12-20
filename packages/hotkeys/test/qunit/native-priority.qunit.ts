import Log from "sap/base/Log";
import HotkeyManager from "ui5/hotkeys/HotkeyManager";
import Component from "sap/ui/core/Component";
import UIComponent from "sap/ui/core/UIComponent";
import Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import Button from "sap/m/Button";
import VBox from "sap/m/VBox";
import Tree from "sap/m/Tree";
import StandardTreeItem from "sap/m/StandardTreeItem";
import { GLOBAL_SCOPE, Platform, UnhandledReason } from "ui5/hotkeys/library";
import { fireBlur, fireKey, fireKeyOn, stubOptionalModule } from "./test-helpers";
import { stubPopupOpen } from "./popup-helpers";

function componentFor(root: HTMLElement) {
  const component = sinon.createStubInstance(UIComponent);
  const control = sinon.createStubInstance(Control);
  control.getDomRef.returns(root);
  component.getRootControl.returns(control);
  return component;
}

let host: HTMLDivElement;
let shell: HTMLButtonElement;
let manager: HotkeyManager;
let listeners: AbortController;

QUnit.module("Native shortcut priority and app ownership", {
  beforeEach() {
    host = document.createElement("div");
    host.tabIndex = 0;
    shell = document.createElement("button");
    document.body.append(host, shell);
    listeners = new AbortController();
    manager = new HotkeyManager(Platform.Windows);
  },
  afterEach() {
    listeners.abort();
    manager.destroy();
    host.remove();
    shell.remove();
  },
});

QUnit.test("a UI5 command, a prevented event and a stopped event each win over a matching chord", (assert) => {
  const calls: string[] = [];
  manager.register("Ctrl+J", () => calls.push("app"));
  const press = () => fireKeyOn(host, "j", { ctrlKey: true });
  for (const action of ["both", "prevent", "stop"]) {
    host.addEventListener(
      "keydown",
      (e) => {
        calls.push(action);
        if (action !== "stop") e.preventDefault();
        if (action !== "prevent") e.stopPropagation();
      },
      { once: true },
    );
    const e = press();
    assert.strictEqual(e.defaultPrevented, action !== "stop", "only the native handler decides cancellation");
  }
  assert.deepEqual(calls, ["both", "prevent", "stop"]);
  assert.ok(press().defaultPrevented, "an unclaimed key still invokes the app");
  assert.deepEqual(calls, ["both", "prevent", "stop", "app"]);
});

QUnit.test("an explicit override runs before document capture only for that enabled, in-scope chord", (assert) => {
  const calls: string[] = [];
  document.addEventListener(
    "keydown",
    (e) => {
      calls.push("shell");
      e.preventDefault();
    },
    { capture: true, signal: listeners.signal },
  );
  const chord = manager.register("Alt+H", () => calls.push("app"), { scope: "editor", overrideNative: true });
  manager.register("Alt+S", () => calls.push("other"));
  const press = () => fireKeyOn(host, "h", { altKey: true });
  press();
  const scope = manager.pushScope("editor");
  press();
  fireKeyOn(host, "s", { altKey: true });
  chord.setOptions({ enabled: false });
  press();
  chord.setOptions({
    enabled: () => {
      scope.release();
      return true;
    },
  });
  press();
  assert.notOk(scope.isActive, "the editor closed during its eligibility check");
  assert.deepEqual(calls, ["shell", "app", "shell", "shell", "shell"]);
  assert.throws(() => manager.register("G H", () => {}, { overrideNative: true }), /overrideNative/);
});

QUnit.test("an override never runs twice when propagation and browser defaults are allowed", (assert) => {
  const calls: string[] = [];
  manager.register("J", () => calls.push("app"), {
    overrideNative: true,
    stopPropagation: false,
    preventDefault: false,
  });
  host.addEventListener("keydown", () => calls.push("target"), { once: true });
  fireKeyOn(host, "j");
  assert.deepEqual(calls, ["app", "target"]);
});

QUnit.test("UI5 focus navigation stays available even when the host only observes the key", (assert) => {
  let app = 0;
  let native = 0;
  host.addEventListener("keydown", () => native++);
  for (const key of [
    "Tab",
    "Shift+Tab",
    "F6",
    "Shift+F6",
    "Ctrl+Alt+Shift+P",
    "Ctrl+Alt+Shift+S",
    "Ctrl+Alt+Shift+T",
  ]) {
    manager.register(key, () => app++);
  }
  for (const key of ["Tab", "F6"]) {
    fireKeyOn(host, key);
    fireKeyOn(host, key, { shiftKey: true });
  }
  for (const key of ["p", "s", "t"]) fireKeyOn(host, key, { ctrlKey: true, altKey: true, shiftKey: true });
  assert.strictEqual(native, 7);
  assert.strictEqual(app, 0);
  manager.register("F8", () => app++);
  fireKeyOn(host, "F8");
  assert.strictEqual(app, 1, "An unclaimed function key still works");
});

QUnit.test("FLP reservations also cover unmarked and forwarded keys, sequence steps and recording", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    manager = new HotkeyManager({ ownsEvent: () => true });
    const calls: string[] = [];
    for (const key of [
      "Ctrl+F1",
      "Ctrl+,",
      "Ctrl+Shift+F",
      "Meta+Shift+F",
      "Alt+H",
      "Alt+F",
      "Alt+S",
      "Alt+N",
      "Alt+A",
      "Alt+M",
      "G Ctrl+F1",
      "Ctrl+F1 I",
      "Ctrl+S",
    ]) {
      manager.register(key, () => calls.push(key));
    }
    fireKeyOn(host, "g");
    const help = () => fireKeyOn(host, "F1", { ctrlKey: true });
    assert.notOk(help().defaultPrevented);
    fireKeyOn(host, "i");
    for (const letter of ["h", "f", "s", "n", "a", "m"]) fireKeyOn(host, letter, { altKey: true });
    fireKeyOn(host, ",", { ctrlKey: true });
    fireKeyOn(host, "F", { ctrlKey: true, shiftKey: true });
    fireKeyOn(host, "F", { metaKey: true, shiftKey: true });
    fireKeyOn(host, "s", { ctrlKey: true });
    assert.deepEqual(calls, ["Ctrl+S"], "Save is available when the shell did not consume it");
    const recorder = manager.createRecorder({ onRecord: (key) => calls.push(key) });
    recorder.start();
    assert.notOk(help().defaultPrevented);
    assert.ok(recorder.isRecording);
    fireKeyOn(host, "k");
    assert.deepEqual(calls, ["Ctrl+S", "K"]);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("FLP reservations respect logical letters and still cover Option symbols", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    manager = new HotkeyManager({ ownsEvent: () => true });
    const calls: string[] = [];
    manager.register("Alt+Q", () => calls.push("Q"));
    fireKeyOn(host, "q", { altKey: true, code: "KeyA", keyCode: 81 });
    assert.deepEqual(calls, ["Q"], "AZERTY Alt+Q is not the FLP's Alt+A");
    const forwarded = fireKeyOn(host, "q", { altKey: true, code: "KeyA", keyCode: 65 });
    assert.notOk(forwarded.defaultPrevented, "the FLP agent forwards Alt+A based on keyCode");
    assert.deepEqual(calls, ["Q"], "an app binding for the reported letter must not fire as well");
    const recorder = manager.createRecorder({ onRecord: (key) => calls.push(key) });
    recorder.start();
    const settings = fireKeyOn(host, ";", { ctrlKey: true, code: "Semicolon", keyCode: 188 });
    assert.notOk(settings.defaultPrevented, "the shell interprets keyCode 188 as comma");
    assert.ok(recorder.isRecording, "settings cannot be rebound by the recorder");
    const option = fireKeyOn(host, "˙", { altKey: true, code: "KeyH" });
    assert.notOk(option.defaultPrevented);
    assert.ok(recorder.isRecording, "Option+H still belongs to the shell");
    const help = fireKeyOn(host, "F2", { ctrlKey: true, keyCode: 112 });
    assert.notOk(help.defaultPrevented, "a forwarded Ctrl+F1 remains a shell action");
    const physicalComma = fireKeyOn(host, ";", { ctrlKey: true, code: "Comma" });
    assert.notOk(physicalComma.defaultPrevented, "a punctuation layout can report another character for comma");
    fireKeyOn(host, "j", { ctrlKey: true, code: "Comma" });
    assert.deepEqual(calls, ["Q", "Control+J"], "a reported letter remains a logical key");
  } finally {
    sandbox.restore();
  }
});

QUnit.test("FLP body keys on entry belong only to the current app, even with two visible roots", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const a = componentFor(host);
  const b = componentFor(shell);
  let current = { componentInstance: a, homePage: false };
  const service = Promise.resolve({ getCurrentApplication: () => current });
  const calls: string[] = [];
  const press = () => fireKeyOn(document.body, "j");
  let other: HotkeyManager | undefined;
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", { getServiceAsync: () => service });
    manager = new HotkeyManager({ component: a });
    other = new HotkeyManager({ component: b });
    manager.register("J", () => calls.push("a"));
    other.register("J", () => calls.push("b"));
    assert.notOk(press().defaultPrevented, "unknown while the service loads");
    await service;
    press();
    assert.deepEqual(calls, ["a"], "initial body focus");
    current = { componentInstance: b, homePage: false };
    press();
    assert.deepEqual(calls, ["a", "b"], "resolve the live application, not the one reported during init");
    current.homePage = true;
    assert.notOk(press().defaultPrevented, "Home is owned by FLP");
    current.homePage = false;
    host.focus();
    host.blur();
    assert.notOk(press().defaultPrevented, "focus in a different visible component is not a fallback");
    assert.notOk(press().defaultPrevented, "a rejected press cannot reacquire ownership");
    other.setActive(false);
    other.setActive(true);
    press();
    assert.deepEqual(calls, ["a", "b", "b"], "restored foreground app");
    assert.notOk(fireKeyOn(document.body, "h", { altKey: true }).defaultPrevented, "native keys still win");
  } finally {
    other?.destroy();
    sandbox.restore();
  }
});

QUnit.test("without AppLifeCycle, generic FLP keys need a visible app and a matching interaction", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const component = componentFor(host);
  const pointer = (target: HTMLElement) => target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  const press = () => fireKeyOn(document.body, "j").defaultPrevented;
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    manager = new HotkeyManager({ component });
    manager.register("J", () => {});
    assert.notOk(press(), "no ownership inferred at startup");
    host.focus();
    host.blur();
    assert.ok(press(), "focus loss after an interaction");
    assert.ok(press(), "a second command is still in the same app");
    pointer(shell);
    assert.notOk(press(), "even a non-focusable shell click leaves the app");
    pointer(host);
    assert.ok(press(), "empty space within the app");
    host.hidden = true;
    assert.notOk(press(), "hidden app");
    host.hidden = false;
    assert.notOk(press(), "no stale ownership after losing the event");
    pointer(host);
    manager.setActive(false);
    pointer(host);
    manager.setActive(true);
    assert.notOk(press(), "a suspended component cannot retain focus");
    pointer(host);
    pointer(document.body);
    assert.notOk(press(), "the document itself is outside the app");
  } finally {
    sandbox.restore();
  }
});

QUnit.test("destroying one app while AppLifeCycle loads leaves its sibling in charge", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const first = componentFor(host);
  const second = componentFor(shell);
  const current = sinon.stub().returns({ componentInstance: second });
  const service = Promise.resolve({ getCurrentApplication: current });
  const calls: string[] = [];
  try {
    const lookup = sinon.stub();
    lookup.withArgs("AppLifeCycle").returns(service);
    stubOptionalModule(sandbox, "sap/ushell/Container", { getServiceAsync: lookup });
    const previous = new HotkeyManager({ component: first });
    previous.register("J", () => calls.push("closed"), { overrideNative: true });
    manager = new HotkeyManager({ component: second });
    manager.register("J", () => calls.push("active"));
    previous.destroy();
    await service;
    assert.ok(fireKeyOn(document.body, "j").defaultPrevented);
    assert.deepEqual(calls, ["active"]);
    assert.ok(current.calledOnce, "the destroyed manager never asks for the foreground application");
  } finally {
    sandbox.restore();
  }
});

QUnit.test("a rejected AppLifeCycle lookup falls back to actual app interaction", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const calls: string[] = [];
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {
      getServiceAsync: () => Promise.reject(new Error("Service unavailable")),
    });
    manager = new HotkeyManager({ component: componentFor(host) });
    manager.register("J", () => calls.push("app"));
    await Promise.resolve();
    assert.notOk(fireKeyOn(document.body, "j").defaultPrevented);
    host.focus();
    host.blur();
    assert.ok(fireKeyOn(document.body, "j").defaultPrevented);
    shell.focus();
    shell.blur();
    assert.notOk(fireKeyOn(document.body, "j").defaultPrevented);
    assert.deepEqual(calls, ["app"]);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("keyboard, pointer and focus listeners survive reactivation and detach together", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    const add = sandbox.spy(EventTarget.prototype, "addEventListener");
    manager = new HotkeyManager({ component: componentFor(host) });
    const signals = new Set<AbortSignal>();
    const types: string[] = [];
    for (const {
      args: [type, , options],
      thisValue,
    } of add.getCalls()) {
      if (thisValue !== document && thisValue !== window) continue;
      if (typeof options === "object" && options?.signal) {
        signals.add(options.signal);
        types.push(type);
      }
    }
    for (const type of ["blur", "focusin", "focusout", "keyup", "pointerdown", "visibilitychange"]) {
      assert.ok(types.includes(type), `${type} listens with an abort signal`);
    }
    assert.strictEqual(types.filter((type) => type === "keydown").length, 2, "capture and bubble");
    assert.strictEqual(signals.size, 1, "one listener lifetime per manager");
    const [signal] = signals;
    const action = sinon.spy();
    manager.register("J", action);
    for (let i = 0; i < 2; i++) {
      manager.setActive(false);
      fireKeyOn(host, "j");
      manager.setActive(true);
      fireKeyOn(host, "j");
    }
    const tracker = manager.getKeyStateTracker();
    assert.ok(tracker.isKeyHeld("j"));
    host.addEventListener("keyup", (event) => event.stopPropagation(), { once: true });
    host.dispatchEvent(new KeyboardEvent("keyup", { key: "j", bubbles: true }));
    assert.notOk(tracker.isKeyHeld("j"), "release is observed before the control stops keyup");
    assert.notOk(signal?.aborted);
    manager.destroy();
    manager.destroy();
    assert.ok(signal?.aborted, "destroy removes the actual listeners");
    fireKeyOn(host, "j");
    assert.ok(action.calledTwice, "one invocation per active press");
  } finally {
    sandbox.restore();
  }
});

QUnit.test("rejected ownership and popover policies cannot grant priority", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const log = sandbox.stub(Log, "error");
  const action = sinon.spy();
  try {
    // @ts-expect-error JavaScript callers may accidentally return promises.
    manager = new HotkeyManager({ ownsEvent: () => Promise.reject(new Error("host")) });
    manager.register("J", action, { overrideNative: true });
    assert.notOk(fireKeyOn(shell, "j").defaultPrevented);
    manager.destroy();

    stubOptionalModule(sandbox, "sap/m/InstanceManager", { hasOpenDialog: () => false, getOpenPopovers: () => [{}] });
    // @ts-expect-error A popover exemption must be a synchronous false.
    manager = new HotkeyManager({ isPopoverBlocking: () => Promise.reject(new Error("overlay")) });
    manager.register("K", action);
    assert.notOk(fireKeyOn(host, "k").defaultPrevented);
    await Promise.resolve();
    assert.ok(action.notCalled);
    assert.deepEqual(
      log.getCalls().map(({ args }) => String(args[1])),
      ["Error: host", "Error: overlay"],
    );
  } finally {
    sandbox.restore();
  }
});

QUnit.test("an ownership error cannot widen the application to the whole window", (assert) => {
  manager.destroy();
  manager = new HotkeyManager({
    ownsEvent: (event) => {
      if (event.target === shell) throw new Error("not ready");
      return event.target === host;
    },
  });
  const action = sinon.spy();
  manager.register("J", action, { overrideNative: true });
  assert.notOk(fireKeyOn(shell, "j").defaultPrevented);
  assert.deepEqual(manager.getKeyStateTracker().getHeldKeys(), []);
  assert.ok(action.notCalled);
  fireKeyOn(host, "j");
  assert.ok(action.calledOnce);
});

QUnit.test(
  "a bare FLP manager cannot claim the previous app during navigation, even for an override",
  async (assert) => {
    manager.destroy();
    const sandbox = sinon.createSandbox();
    const previous = componentFor(shell);
    const ready = Promise.resolve({ getCurrentApplication: () => ({ homePage: false, componentInstance: previous }) });
    try {
      stubOptionalModule(sandbox, "sap/ushell/Container", { getServiceAsync: () => ready });
      const warning = sandbox.stub(Log, "warning");
      manager = new HotkeyManager();
      assert.ok(
        warning.calledWith(sinon.match(/component.*ownsEvent/)),
        "Warn with both supported ways to supply the owner",
      );
      const calls: string[] = [];
      manager.register("J", () => calls.push("bare"), { overrideNative: true });
      await ready;
      const shellEvent = fireKeyOn(shell, "j");
      assert.notOk(shellEvent.defaultPrevented);
      assert.deepEqual(calls, []);
      const app = new HotkeyManager({ ownsEvent: (event) => event.composedPath().includes(host) });
      try {
        app.register("J", () => calls.push("app"));
        fireKeyOn(shell, "j");
        fireKeyOn(host, "j");
        assert.deepEqual(calls, ["app"]);
      } finally {
        app.destroy();
      }
    } finally {
      sandbox.restore();
    }
  },
);

QUnit.test("new bindings added by control listeners cannot accept the same event", (assert) => {
  const calls: string[] = [];
  manager.setUnhandledHandler(({ event }) => calls.push(event.key));
  host.addEventListener(
    "keydown",
    () => {
      manager.register("J", () => calls.push("chord"));
      manager.register("J I", () => calls.push("sequence"), { onPending: () => calls.push("pending") });
    },
    { once: true },
  );
  fireKeyOn(host, "j");
  fireKeyOn(host, "i");
  assert.deepEqual(calls, ["j", "i"], "The new chord and prefix leave the first press unclaimed");
  fireKeyOn(host, "j");
  fireKeyOn(host, "i");
  assert.deepEqual(calls, ["j", "i", "chord", "pending", "sequence"]);
});

QUnit.test(
  "button activation, grid navigation, typeahead and native text editing stay with their controls",
  (assert) => {
    const calls: string[] = [];
    for (const key of ["Enter", "Space", "ArrowDown", "G", "Ctrl+A", "Ctrl+S"]) {
      manager.register(key, () => calls.push(key));
    }
    const grid = document.createElement("div");
    grid.role = "grid";
    const cell = document.createElement("div");
    cell.role = "gridcell";
    grid.append(cell);
    const input = document.createElement("input");
    const textbox = document.createElement("div");
    textbox.setAttribute("role", "textbox");
    const menu = document.createElement("div");
    menu.role = "menu";
    const toolbar = document.createElement("div");
    toolbar.role = "toolbar";
    host.append(grid, input, textbox, menu, toolbar);
    fireKeyOn(shell, "Enter");
    fireKeyOn(shell, " ");
    fireKeyOn(cell, "ArrowDown");
    fireKeyOn(cell, "g");
    fireKeyOn(menu, "g");
    fireKeyOn(toolbar, "g");
    fireKeyOn(toolbar, "ArrowDown");
    fireKeyOn(textbox, "g");
    fireKeyOn(input, "a", { ctrlKey: true });
    fireKeyOn(input, "s", { ctrlKey: true });
    fireKeyOn(host, "Enter");
    assert.deepEqual(calls, ["G", "G", "Ctrl+S", "Enter"]);
  },
);

QUnit.test("a focused menu outside InstanceManager still suppresses background actions", (assert) => {
  const menu = document.createElement("ul");
  menu.role = "menu";
  const item = document.createElement("li");
  item.role = "menuitem";
  menu.append(item);
  host.append(menu);
  const calls: string[] = [];
  manager.register("Ctrl+S", () => calls.push("save"));
  manager.register("F8", () => calls.push("menu"), { suppressInPopups: false });
  manager.register("F9 F10", () => calls.push("sequence"));
  manager.setUnhandledHandler(({ reason, isPopupOpen, event }) => {
    if (event.key === "s") {
      assert.strictEqual(reason, UnhandledReason.PopupSuppressed);
      assert.ok(isPopupOpen);
      calls.push("suppressed");
    }
  });
  assert.notOk(fireKeyOn(item, "s", { ctrlKey: true }).defaultPrevented);
  fireKeyOn(item, "F8");
  fireKeyOn(item, "F9");
  fireKeyOn(host, "F10");
  assert.deepEqual(calls, ["suppressed", "menu"], "no Save or partial sequence escapes the menu");
  fireKeyOn(host, "s", { ctrlKey: true });
  assert.deepEqual(calls, ["suppressed", "menu", "save"], "the same shortcut works back in app content");
});

QUnit.test("a real sap.m.Tree keeps navigation and can yield unclaimed letters to the app", async (assert) => {
  const calls: string[] = [];
  for (const key of ["G", "Enter", "Space", "ArrowRight"]) manager.register(key, () => calls.push(key));
  const model = new JSONModel({ nodes: [{ title: "First" }, { title: "Garden" }] });
  const tree = new Tree({
    items: { path: "/nodes", template: new StandardTreeItem({ title: "{title}" }), templateShareable: false },
  });
  try {
    tree.setModel(model);
    const rendered = new Promise<void>((resolve) => tree.addEventDelegate({ onAfterRendering: () => resolve() }));
    tree.placeAt(host);
    await rendered;
    const first = tree.getItems()[0]!;
    const item = first.getDomRef()!;
    assert.ok(item.closest('[role="tree"]'), "real UI5 tree semantics");
    first.focus();
    fireKeyOn(item, "g", { code: "KeyG" });
    assert.deepEqual(calls, ["G"], "no letter typeahead in a plain sap.m.Tree");
    item.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
    fireKeyOn(item, "g", { code: "KeyG" });
    fireKeyOn(item, " ");
    fireKeyOn(item, "Enter");
    fireKeyOn(item, "ArrowRight");
    assert.deepEqual(calls, ["G"], "a handled key, activation and navigation stay with the control");
  } finally {
    tree.destroy();
    model.destroy();
  }
});

QUnit.test("a read-only value-help field keeps F4 and a nested ARIA text editor keeps its text", (assert) => {
  const calls: string[] = [];
  manager.register("F4", () => calls.push("value help"));
  manager.register("G", () => calls.push("text"));
  const input = document.createElement("input");
  input.readOnly = true;
  const editor = document.createElement("div");
  editor.role = "textbox";
  const child = document.createElement("span");
  editor.append(child);
  host.append(editor, input);
  assert.notOk(fireKeyOn(input, "F4").defaultPrevented);
  assert.notOk(fireKeyOn(child, "g").defaultPrevented);
  fireKeyOn(host, "F4");
  fireKeyOn(host, "g");
  assert.deepEqual(calls, ["value help", "text"]);
});

QUnit.test("Escape cancels recording even when a native dialog consumes it", (assert) => {
  let closed = 0;
  const calls: string[] = [];
  const recorder = manager.createRecorder({ onRecord: (key) => calls.push(key), onCancel: () => calls.push("cancel") });
  manager.register("J", () => calls.push("app"));
  host.role = "dialog";
  host.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closed++;
    event.preventDefault();
    event.stopPropagation();
  });
  recorder.start();
  fireKeyOn(host, "Escape");
  assert.strictEqual(closed, 1);
  assert.notOk(recorder.isRecording);
  fireKeyOn(shell, "j");
  assert.deepEqual(calls, ["cancel", "app"]);
});

QUnit.test("a native action interrupts a sequence even if the event never bubbles", (assert) => {
  let calls = 0;
  manager.register("G I", () => calls++);
  fireKeyOn(host, "g");
  host.addEventListener("keydown", (e) => e.stopPropagation(), { once: true });
  fireKeyOn(host, "x");
  fireKeyOn(host, "i");
  fireKeyOn(host, "g");
  host.addEventListener("keydown", (e) => e.preventDefault(), { once: true });
  fireKeyOn(host, "i");
  assert.strictEqual(calls, 0);
  fireKeyOn(host, "g");
  fireKeyOn(host, "i");
  assert.strictEqual(calls, 1);
});

QUnit.test("ownership gates override, recording, tracking and sequence progress in the same window", (assert) => {
  manager.destroy();
  manager = new HotkeyManager({ ownsEvent: (event) => event.composedPath().includes(host) });
  const calls: string[] = [];
  manager.register("J", () => calls.push("override"), { overrideNative: true });
  manager.register("G I", () => calls.push("sequence"));
  fireKeyOn(shell, "j");
  assert.deepEqual(manager.getKeyStateTracker().getHeldKeys(), []);
  fireKeyOn(host, "j");
  fireKeyOn(host, "g");
  fireKeyOn(shell, "i");
  fireKeyOn(host, "i");
  const recorder = manager.createRecorder({ onRecord: (key) => calls.push(key) });
  recorder.start();
  assert.notOk(fireKeyOn(shell, "j").defaultPrevented);
  assert.deepEqual(calls, ["override"]);
  recorder.start();
  fireKeyOn(host, "k");
  assert.deepEqual(calls, ["override", "K"]);
});

QUnit.test("deactivation clears transients, keeps registrations, and cannot intercept a sibling app", (assert) => {
  const calls: string[] = [];
  const sibling = new HotkeyManager();
  try {
    sibling.register("J", () => calls.push("sibling"));
    const handle = manager.register("J", () => calls.push("app"));
    manager.register("G I", () => calls.push("seq"));
    fireKeyOn(host, "g");
    manager.setActive(false);
    manager.setActive(false);
    const tracker = manager.getKeyStateTracker();
    assert.deepEqual(tracker.getHeldKeys(), []);
    const recorder = manager.createRecorder({ onRecord: () => calls.push("recorder") });
    recorder.start();
    assert.notOk(recorder.isRecording);
    fireKeyOn(host, "j");
    assert.deepEqual(tracker.getHeldKeys(), []);
    assert.deepEqual(calls, ["sibling"]);
    sibling.setActive(false);
    manager.setActive(true);
    manager.setActive(true);
    assert.ok(manager.isActive());
    assert.ok(handle.isActive);
    fireKeyOn(host, "i");
    fireKeyOn(host, "j");
    recorder.start();
    manager.setActive(false);
    assert.notOk(recorder.isRecording);
    assert.deepEqual(calls, ["sibling", "app"]);
    manager.destroy();
    assert.notOk(manager.isActive());
  } finally {
    sibling.destroy();
  }
});

QUnit.test("blur, brief suspension, a temporary scope and a recording session each reset progress", (assert) => {
  const recorder = manager.createRecorder({ onRecord: () => {} });
  let fired = 0;
  manager.register("G I", () => fired++);
  for (const reset of [
    () => fireBlur(),
    () => manager.suspendDispatch().release(),
    () => manager.pushScope("dialog").release(),
    () => {
      recorder.start();
      recorder.stop();
    },
  ]) {
    fireKeyOn(host, "g");
    reset();
    fireKeyOn(host, "i");
  }
  assert.strictEqual(fired, 0);
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE);
  fireKeyOn(host, "g");
  fireKeyOn(host, "i");
  assert.strictEqual(fired, 1);
});

QUnit.test("callbacks cannot register a second winner or mutate the compiled binding", (assert) => {
  const calls: string[] = [];
  manager.register(
    "J",
    (_event, details) => {
      calls.push("target");
      details.parsedHotkey.key = "H";
      if (calls.length === 1) {
        manager.register("J", () => calls.push("late"));
        manager.register("J I", () => calls.push("late sequence"));
      }
    },
    { target: host, stopPropagation: false },
  );
  fireKeyOn(host, "j");
  fireKeyOn(host, "i");
  fireKeyOn(host, "h");
  assert.deepEqual(calls, ["target"]);
  fireKeyOn(host, "j");
  fireKeyOn(host, "i");
  assert.deepEqual(calls, ["target", "target", "late", "late sequence"]);
});

QUnit.test("a removed or retargeted registration cannot win from inside its own predicate", (assert) => {
  const calls: string[] = [];
  const first = manager.register("J", () => calls.push("removed"), {
    enabled: () => {
      first.unregister();
      return true;
    },
  });
  const second = manager.register("K", () => calls.push("moved"), {
    enabled: () => {
      second.setOptions({ target: host, enabled: true });
      return true;
    },
  });
  fireKeyOn(host, "j");
  assert.notOk(first.isActive, "The predicate ran and removed its registration");
  assert.notOk(fireKeyOn(host, "k").defaultPrevented);
  assert.ok(fireKeyOn(host, "k").defaultPrevented);
  assert.deepEqual(calls, ["moved"], "The new target becomes eligible on the next press");
});

QUnit.test("a target that unregisters itself cannot supply stale diagnostics", (assert) => {
  const reasons: UnhandledReason[] = [];
  manager.setUnhandledHandler(({ reason }) => reasons.push(reason));
  const enabled = sinon.stub().returns(true);
  const binding = manager.register("J", () => {}, {
    target: () => {
      binding.unregister();
      return shell;
    },
    enabled,
  });
  manager.register("K", () => {}, { target: () => shell });
  fireKeyOn(host, "j");
  fireKeyOn(host, "k");
  assert.notOk(binding.isActive);
  assert.ok(enabled.notCalled);
  assert.deepEqual(reasons, [UnhandledReason.NoMatch, UnhandledReason.TargetMismatch]);
});

QUnit.test("opening a popup in a target callback ends the press before the next binding or sequence", (assert) => {
  const sandbox = sinon.createSandbox();
  try {
    const dialog = stubPopupOpen(sandbox);
    const calls: string[] = [];
    const first = manager.register(
      "J",
      () => {
        calls.push("open");
        dialog.returns(true);
      },
      { target: host, stopPropagation: false },
    );
    manager.register("J", () => calls.push("global"));
    manager.register("J I", () => calls.push("sequence"));
    fireKeyOn(host, "j");
    dialog.returns(false);
    fireKeyOn(host, "i");
    assert.deepEqual(calls, ["open"]);
    first.unregister();
    fireKeyOn(host, "j");
    fireKeyOn(host, "i");
    assert.deepEqual(calls, ["open", "global", "sequence"]);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("an unrelated override cannot consume the one-shot Escape path and window blur forgets it", (assert) => {
  let calls = 0;
  const key = manager.register("K", () => {}, { overrideNative: true });
  manager.register("Escape", () => calls++, { target: host });
  host.focus();
  host.blur();
  fireKey("Escape");
  fireKey("Escape");
  assert.strictEqual(calls, 1);
  key.unregister();
  host.focus();
  host.blur();
  fireBlur();
  fireKey("Escape");
  assert.strictEqual(calls, 1, "window blur clears fallback focus");
});

QUnit.test("hidden pages drop progress, recording and held keys without releasing an existing guard", (assert) => {
  let visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  const change = (state: string) => {
    visibility = state;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  try {
    const calls: string[] = [];
    manager.register("G I", () => calls.push("sequence"));
    manager.register("J", () => calls.push("override"), { overrideNative: true });
    const recorder = manager.createRecorder({
      onRecord: (key) => calls.push(key),
      onCancel: () => calls.push("cancel"),
    });
    fireKeyOn(host, "g");
    change("hidden");
    change("visible");
    fireKeyOn(host, "i");
    recorder.start();
    change("hidden");
    recorder.start();
    fireKeyOn(host, "j");
    assert.notOk(recorder.isRecording);
    assert.deepEqual(manager.getKeyStateTracker().getHeldKeys(), []);
    change("visible");
    const guard = manager.suspendDispatch();
    manager.setActive(false);
    manager.setActive(true);
    fireKeyOn(host, "j");
    assert.ok(guard.isActive);
    assert.deepEqual(calls, ["cancel"]);
    guard.release();
    fireKeyOn(host, "j");
    fireKeyOn(host, "g");
    fireKeyOn(host, "i");
    assert.deepEqual(calls, ["cancel", "override", "sequence"]);
  } finally {
    Reflect.deleteProperty(document, "visibilityState");
  }
});

QUnit.test("deactivation during a sequence predicate stops evaluating sibling commands", (assert) => {
  let reads = 0;
  const first = manager.register("G A", () => {}, {
    enabled: () => {
      manager.setActive(false);
      return true;
    },
  });
  manager.register("G I", () => {}, {
    enabled: () => {
      reads++;
      return true;
    },
  });
  fireKeyOn(host, "g");
  assert.strictEqual(reads, 0);
  first.unregister();
  manager.setActive(true);
  fireKeyOn(host, "g");
  assert.strictEqual(reads, 1);
});

QUnit.test("a disabled predicate runs once when diagnostics are enabled", (assert) => {
  const enabled = sinon.stub().returns(false);
  const action = sinon.spy();
  const skipped: boolean[] = [];
  manager.register("J", action, { enabled });
  manager.setUnhandledHandler(({ skippedRegistration }) => {
    if (skippedRegistration) skipped.push(skippedRegistration.enabled);
  });
  fireKeyOn(host, "j");
  assert.ok(action.notCalled);
  assert.ok(enabled.calledOnce);
  assert.deepEqual(skipped, [false]);
  enabled.returns(true);
  fireKeyOn(host, "j");
  assert.ok(action.calledOnce);
  assert.ok(enabled.calledTwice);
});

QUnit.test("a held one-shot shortcut consumes repeats without releasing them to a fallback", (assert) => {
  const calls: string[] = [];
  manager.pushScope("editor");
  manager.register("Ctrl+S", () => calls.push("save"), { scope: "editor" });
  manager.register("Ctrl+S", () => calls.push("fallback"), { ignoreRepeat: false });
  fireKeyOn(host, "s", { ctrlKey: true, code: "KeyS" });
  assert.ok(fireKeyOn(host, "s", { ctrlKey: true, code: "KeyS", repeat: true }).defaultPrevented);
  assert.deepEqual(calls, ["save"]);
});

QUnit.test("a UI5 control outside the root belongs to its owning component only", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const app = componentFor(host);
  const other = componentFor(shell);
  const child = new Button({ text: "Confirm" });
  const parent = new VBox({ items: [child] });
  let sibling: HotkeyManager | undefined;
  try {
    const rendered = new Promise<void>((resolve) => child.addEventDelegate({ onAfterRendering: () => resolve() }));
    parent.placeAt("qunit-fixture");
    await rendered;
    const element = child.getDomRef()!;
    const owner = sandbox.stub(Component, "getOwnerComponentFor").callThrough();
    owner.withArgs(parent).returns(app);
    manager = new HotkeyManager({ component: app });
    sibling = new HotkeyManager({ component: other });
    const calls: string[] = [];
    manager.register("J", () => calls.push("owner"));
    sibling.register("J", () => calls.push("other"), { overrideNative: true });
    fireKeyOn(element, "j");
    assert.deepEqual(calls, ["owner"]);
    owner.withArgs(child).returns(other);
    fireKeyOn(element, "j");
    assert.deepEqual(calls, ["owner", "other"]);
  } finally {
    sibling?.destroy();
    sandbox.restore();
    parent.destroy();
  }
});

QUnit.test("the current root is resolved on each press and a destroyed component cannot claim keys", (assert) => {
  manager.destroy();
  const component = componentFor(host);
  manager = new HotkeyManager({ component });
  const action = sinon.spy();
  manager.register("J", action, { overrideNative: true });
  host.focus();
  assert.ok(fireKey("j").defaultPrevented, "document keys use the actual focused control");
  component.getRootControl.resetBehavior();
  assert.notOk(fireKeyOn(document.body, "j").defaultPrevented);
  const replacement = sinon.createStubInstance(Control);
  replacement.getDomRef.returns(shell);
  component.getRootControl.returns(replacement);
  assert.notOk(fireKeyOn(window, "j").defaultPrevented);
  assert.ok(fireKeyOn(shell, "j").defaultPrevented);
  component.isDestroyed.returns(true);
  assert.notOk(fireKeyOn(shell, "j").defaultPrevented);
  assert.ok(action.calledTwice);
});

QUnit.test("widget activation, navigation and typeahead survive relaxed registration filters", (assert) => {
  const calls: string[] = [];
  for (const key of [
    "Enter",
    "Space",
    "G",
    "Escape",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "ArrowRight",
    "ArrowLeft",
    "ArrowUp",
    "ArrowDown",
  ]) {
    manager.register(key, () => calls.push(key), { ignoreInputs: false, suppressInPopups: false });
  }
  const link = document.createElement("a");
  link.href = "#";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  const select = document.createElement("select");
  host.append(link, checkbox, select);
  fireKeyOn(link, "Enter");
  fireKeyOn(link, " ");
  fireKeyOn(checkbox, " ");
  fireKeyOn(select, "g");

  const item = document.createElement("span");
  host.append(item);
  for (const role of ["button", "checkbox", "switch", "menuitem", "option", "tab", "treeitem", "link"]) {
    host.role = role;
    fireKeyOn(item, "Enter");
    fireKeyOn(item, " ");
  }
  for (const role of ["slider", "spinbutton", "combobox", "scrollbar", "separator"]) {
    host.role = role;
    for (const key of ["Home", "End", "PageUp", "PageDown", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]) {
      fireKeyOn(item, key);
    }
  }
  for (const role of ["listbox", "menubar", "menu"]) {
    host.role = role;
    fireKeyOn(item, "g");
  }
  host.role = "dialog";
  fireKeyOn(item, "Escape");
  host.removeAttribute("role");
  fireKeyOn(item, "Escape");
  fireKeyOn(item, "Enter");
  assert.deepEqual(calls, ["Space", "Space", "Escape", "Enter"], "links activate on Enter and leave Space available");
});

QUnit.test("selection and clipboard shortcuts stay native in fields even with ignoreInputs disabled", (assert) => {
  const calls: string[] = [];
  for (const key of ["Shift+Insert", "Shift+Delete", "Ctrl+Insert", "Meta+V", "Ctrl+Home", "Delete", "Alt+X"]) {
    manager.register(key, () => calls.push(key), { ignoreInputs: false });
  }
  const field = document.createElement("textarea");
  field.readOnly = true;
  host.append(field);
  for (const target of [field, host]) {
    fireKeyOn(target, "Insert", { shiftKey: true });
    fireKeyOn(target, "Delete", { shiftKey: true });
    fireKeyOn(target, "Insert", { ctrlKey: true });
    fireKeyOn(target, "v", { metaKey: true });
    fireKeyOn(target, "Home", { ctrlKey: true });
    fireKeyOn(target, "Delete");
    fireKeyOn(target, "x", { altKey: true });
  }
  assert.deepEqual(calls, [
    "Delete",
    "Alt+X",
    "Shift+Insert",
    "Shift+Delete",
    "Ctrl+Insert",
    "Meta+V",
    "Ctrl+Home",
    "Delete",
    "Alt+X",
  ]);
});

QUnit.test("a capture override respects cancellation by an earlier window listener", (assert) => {
  manager.destroy();
  window.addEventListener("keydown", (event) => event.preventDefault(), {
    capture: true,
    once: true,
    signal: listeners.signal,
  });
  manager = new HotkeyManager();
  const action = sinon.spy();
  manager.register("J", action, { overrideNative: true });
  fireKeyOn(host, "j");
  assert.ok(action.notCalled);
  fireKeyOn(host, "j");
  assert.ok(action.calledOnce, "The same override runs after the earlier listener is gone");
});

QUnit.test("shell focus or a stopped pointer event clears a recording and held keys immediately", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    manager = new HotkeyManager({ component: componentFor(host) });
    const cancel = sinon.spy();
    const recorded = sinon.spy();
    const recorder = manager.createRecorder({ onRecord: recorded, onCancel: cancel });
    const tracker = manager.getKeyStateTracker();
    for (const leave of ["focus", "pointer"]) {
      host.focus();
      recorder.start();
      fireKeyOn(host, "Shift", { code: "ShiftLeft", shiftKey: true });
      assert.ok(tracker.isKeyHeld("Shift"));
      if (leave === "focus") shell.focus();
      else {
        shell.addEventListener("pointerdown", (event) => event.stopPropagation(), { once: true });
        shell.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      }
      assert.notOk(recorder.isRecording, leave);
      assert.deepEqual(tracker.getHeldKeys(), []);
    }
    assert.ok(cancel.calledTwice);
    host.focus();
    recorder.start();
    fireKeyOn(host, "j");
    assert.deepEqual(recorded.args, [["J"]]);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("a failing popover policy leaves the popup blocking until the app can classify it", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    const popover = {};
    stubOptionalModule(sandbox, "sap/m/InstanceManager", {
      hasOpenDialog: () => false,
      getOpenPopovers: () => [popover],
    });
    const policy = sinon.stub().throws("unavailable");
    manager = new HotkeyManager({ isPopoverBlocking: policy });
    const action = sinon.spy();
    manager.register("J", action, { overrideNative: true });
    assert.notOk(fireKeyOn(host, "j").defaultPrevented);
    assert.ok(policy.calledWith(popover));
    assert.ok(action.notCalled);
    policy.returns(false);
    assert.ok(fireKeyOn(host, "j").defaultPrevented);
    assert.ok(action.calledOnce);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("a held one-shot target does not hand its repeat to the untargeted binding", (assert) => {
  const calls: string[] = [];
  manager.register("J", () => calls.push("panel"), { target: host, stopPropagation: false });
  manager.register("J", () => calls.push("page"), { ignoreRepeat: false });
  fireKeyOn(host, "j");
  assert.deepEqual(calls, ["panel", "page"]);
  fireKeyOn(host, "j", { repeat: true });
  assert.deepEqual(calls, ["panel", "page"]);
});

QUnit.test("a non-reserved chord remains available beside each protected key family", (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  try {
    stubOptionalModule(sandbox, "sap/ushell/Container", {});
    manager = new HotkeyManager({ component: componentFor(host) });
    const calls: string[] = [];
    for (const chord of ["Ctrl+F6", "Alt+F6", "Ctrl+Alt+S", "Alt+Shift+S", "Shift+F", "Meta+F", "Ctrl+F"]) {
      manager.register(chord, () => calls.push(chord));
    }
    fireKeyOn(host, "F6", { ctrlKey: true });
    fireKeyOn(host, "F6", { altKey: true });
    fireKeyOn(host, "s", { ctrlKey: true, altKey: true });
    fireKeyOn(host, "S", { altKey: true, shiftKey: true });
    fireKeyOn(host, "F", { shiftKey: true });
    fireKeyOn(host, "f", { metaKey: true });
    fireKeyOn(host, "f", { ctrlKey: true });
    assert.deepEqual(calls, ["Ctrl+F6", "Alt+F6", "Ctrl+Alt+S", "Alt+Shift+S", "Shift+F", "Meta+F", "Ctrl+F"]);
  } finally {
    sandbox.restore();
  }
});

QUnit.test("a shadow tree inside an app-owned control outside the root belongs to that app", async (assert) => {
  manager.destroy();
  const sandbox = sinon.createSandbox();
  const app = componentFor(host);
  const box = new VBox();
  try {
    const rendered = new Promise<void>((resolve) => box.addEventDelegate({ onAfterRendering: () => resolve() }));
    box.placeAt("qunit-fixture");
    await rendered;
    sandbox.stub(Component, "getOwnerComponentFor").callThrough().withArgs(box).returns(app);
    const wrapper = document.createElement("span");
    box.getDomRef()!.append(wrapper);
    const field = document.createElement("input");
    wrapper.attachShadow({ mode: "open" }).append(field);
    manager = new HotkeyManager({ component: app });
    const action = sinon.spy();
    manager.register("Ctrl+J", action);
    fireKeyOn(field, "j", { ctrlKey: true, composed: true });
    assert.ok(action.calledOnce);
  } finally {
    sandbox.restore();
    box.destroy();
  }
});

QUnit.test("only plain Escape and Escape on an open popup trigger stay with the control", (assert) => {
  const calls: string[] = [];
  for (const key of ["Escape", "Shift+Escape", "Ctrl+Escape"]) {
    manager.register(key, () => calls.push(key), { suppressInPopups: false });
  }
  const item = document.createElement("span");
  host.append(item);
  host.role = "dialog";
  fireKeyOn(item, "Escape");
  fireKeyOn(item, "Escape", { shiftKey: true });
  fireKeyOn(item, "Escape", { ctrlKey: true });
  host.removeAttribute("role");
  host.setAttribute("aria-expanded", "true");
  fireKeyOn(item, "Escape");
  host.setAttribute("aria-haspopup", "listbox");
  fireKeyOn(item, "Escape");
  assert.deepEqual(calls, ["Shift+Escape", "Ctrl+Escape", "Escape"], "an expanded tree node or panel has no Escape");
});

QUnit.test("text field keys stay native only in text fields, not on other input types", (assert) => {
  const calls: string[] = [];
  for (const key of ["F4", "Shift+F4", "Ctrl+Z"]) {
    manager.register(key, () => calls.push(key), { ignoreInputs: false });
  }
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  const field = document.createElement("input");
  field.readOnly = true;
  host.append(checkbox, field);
  for (const target of [field, checkbox]) {
    fireKeyOn(target, "F4");
    fireKeyOn(target, "F4", { shiftKey: true });
    fireKeyOn(target, "z", { ctrlKey: true });
  }
  assert.deepEqual(calls, ["Shift+F4", "F4", "Shift+F4", "Ctrl+Z"]);
});

QUnit.test("a composite widget keeps plain navigation but not Alt or Meta arrows", (assert) => {
  const calls: string[] = [];
  for (const key of ["ArrowDown", "Alt+ArrowDown", "Meta+ArrowLeft"]) {
    manager.register(key, () => calls.push(key), { ignoreInputs: false });
  }
  const tool = document.createElement("button");
  host.role = "toolbar";
  host.append(tool);
  fireKeyOn(tool, "ArrowDown");
  fireKeyOn(tool, "ArrowDown", { altKey: true });
  fireKeyOn(tool, "ArrowLeft", { metaKey: true });
  assert.deepEqual(calls, ["Alt+ArrowDown", "Meta+ArrowLeft"]);
});

QUnit.test("an ignored repeat reports its own binding, and only when nothing handled the key", (assert) => {
  const skipped: { reason: string; id?: string }[] = [];
  manager.setUnhandledHandler(({ reason, skippedRegistration }) =>
    skipped.push({ reason, id: skippedRegistration?.id }),
  );
  manager.pushScope("editor");
  manager.register("F5", () => {}, { scope: "editor", enabled: false });
  const held = manager.register("F5", () => {});
  fireKeyOn(host, "F5", { repeat: true });
  assert.deepEqual(skipped, [{ reason: UnhandledReason.RepeatIgnored, id: held.id }]);

  const panel = sinon.spy();
  manager.register("J", panel, { target: host, stopPropagation: false, ignoreRepeat: false });
  manager.register("J", () => {});
  fireKeyOn(host, "j", { repeat: true });
  assert.ok(panel.calledOnce, "the target handled the held key");
  assert.strictEqual(skipped.length, 1, "a handled key is not reported as unhandled");
});

QUnit.test("an override binding that is skipped still explains the unhandled key", (assert) => {
  const skipped: string[] = [];
  manager.setUnhandledHandler(({ reason }) => skipped.push(reason));
  const handle = manager.register("J", () => {}, { overrideNative: true, enabled: false });
  fireKeyOn(host, "j");
  handle.setOptions({ enabled: true });
  assert.ok(fireKeyOn(host, "j").defaultPrevented, "the same binding is live once enabled");
  assert.deepEqual(skipped, [UnhandledReason.Disabled]);
});

QUnit.test("Alt+Backspace and Alt+Delete stay with focused text fields for word deletion", (assert) => {
  const input = document.createElement("input");
  input.type = "text";
  host.appendChild(input);
  const calls: string[] = [];
  manager.register("Alt+Backspace", () => calls.push("Alt+Backspace"), { ignoreInputs: false });
  manager.register("Alt+Delete", () => calls.push("Alt+Delete"), { ignoreInputs: false });

  fireKeyOn(input, "Backspace", { altKey: true });
  fireKeyOn(input, "Delete", { altKey: true });
  assert.deepEqual(calls, [], "word-delete shortcuts stay with the text field");

  fireKeyOn(host, "Backspace", { altKey: true });
  fireKeyOn(host, "Delete", { altKey: true });
  assert.deepEqual(calls, ["Alt+Backspace", "Alt+Delete"], "the same bindings still work outside text fields");
});

QUnit.test(
  "aria-readonly textbox keeps copy/select field shortcuts while allowing single-letter bindings",
  (assert) => {
    const box = document.createElement("div");
    box.setAttribute("role", "textbox");
    box.setAttribute("aria-readonly", "true");
    host.appendChild(box);
    const calls: string[] = [];
    manager.register("Ctrl+C", () => calls.push("Ctrl+C"));
    manager.register("J", () => calls.push("J"));

    fireKeyOn(box, "c", { ctrlKey: true });
    fireKeyOn(box, "j");
    assert.deepEqual(calls, ["J"], "Ctrl+C stays with the read-only textbox while J still fires");
  },
);
