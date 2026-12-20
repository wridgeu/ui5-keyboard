import HotkeyManager from "ui5/hotkeys/HotkeyManager";
import { ConflictBehavior, GLOBAL_SCOPE, Platform } from "ui5/hotkeys/library";
import { parseHotkey } from "ui5/hotkeys/parse";
import type { HotkeyRegistration, ResolvedHotkeyOptions } from "ui5/hotkeys/internal/types";

export function makeRegistration(
  id: string,
  hotkey = "Escape",
  overrides: Partial<ResolvedHotkeyOptions> = {},
): HotkeyRegistration {
  return {
    id,
    revision: 0,
    overrideNative: false,
    active: true,
    hotkey,
    normalizedHotkey: hotkey,
    parsedHotkey: parseHotkey(hotkey, Platform.Windows),
    callback: () => {},
    options: {
      enabled: true,
      preventDefault: true,
      stopPropagation: true,
      ignoreInputs: "auto",
      scope: GLOBAL_SCOPE,
      description: "",
      ignoreRepeat: true,
      suppressInPopups: false,
      conflictBehavior: ConflictBehavior.Warn,
      target: null,
      ...overrides,
    },
  };
}

/** Simulate one optional runtime dependency while forwarding all other module lookups. */
export function stubOptionalModule(sandbox: sinon.SinonSandbox, name: string, value: unknown): void {
  // Only the global loader can answer whether a module is already available.
  // ui5lint-disable-next-line no-globals
  sandbox.stub(sap.ui, "require").callThrough().withArgs(name).returns(value);
}

function buildKeyEvent(type: "keydown" | "keyup", key: string, options?: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent(type, { bubbles: true, cancelable: true, ...options, key });
}

export function fireKey(key: string, options?: KeyboardEventInit): KeyboardEvent {
  return fireKeyOn(document, key, options);
}

/**
 * Dispatch a keydown event on a specific element.
 * Both phases of the dispatcher see the correct composed path.
 */
export function fireKeyOn(target: EventTarget, key: string, options?: KeyboardEventInit): KeyboardEvent {
  const event = buildKeyEvent("keydown", key, options);
  target.dispatchEvent(event);
  return event;
}

/**
 * Dispatch a keyup event on document.
 */
export function fireKeyUp(key: string, options?: KeyboardEventInit): void {
  const event = buildKeyEvent("keyup", key, options);
  document.dispatchEvent(event);
}

/** Only direct tracker tests need to simulate the read-only isTrusted flag. */
export function trustedKeyEvent(key: string, options: KeyboardEventInit = {}): KeyboardEvent {
  return new Proxy(buildKeyEvent("keydown", key, options), {
    get(target, prop) {
      if (prop === "isTrusted") return true;
      if (prop === "getModifierState") return target.getModifierState.bind(target);
      return Reflect.get(target, prop, target);
    },
  });
}

/**
 * Dispatch a blur event on window.
 */
export function fireBlur(): void {
  window.dispatchEvent(new Event("blur"));
}

let _testManager: HotkeyManager | null = null;

/**
 * Destroy the currently tracked test HotkeyManager instance.
 * Safe to call when no instance exists or when already destroyed.
 */
export function destroyHotkeyManager(): void {
  _testManager?.destroy();
  _testManager = null;
}

/**
 * Create a fresh HotkeyManager for testing, optionally pinning the platform.
 * Destroys the previous tracked instance first.
 */
export function createHotkeyManager(platform?: Platform): HotkeyManager {
  destroyHotkeyManager();
  _testManager = new HotkeyManager(platform);
  return _testManager;
}
