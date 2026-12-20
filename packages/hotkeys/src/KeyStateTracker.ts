import { MODIFIER_KEYS } from "./internal/constants";
import { INTERNAL_TOKEN } from "./internal/internal-token";
import { invokeCallback } from "./internal/callbacks";
import { Platform } from "./library";

import type { CanonicalModifier } from "./types";

const LOG_COMPONENT = "ui5.hotkeys.KeyStateTracker";

const MODIFIER_CODE_TO_NAME: Readonly<Record<string, CanonicalModifier>> = {
  AltLeft: "Alt",
  AltRight: "Alt",
  ControlLeft: "Control",
  ControlRight: "Control",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  MetaLeft: "Meta",
  MetaRight: "Meta",
  OSLeft: "Meta",
  OSRight: "Meta",
};

/**
 * Tracks which keys are currently held down.
 *
 * Includes a macOS fix for stuck keys when a modifier is released
 * (Cmd+Tab swallows the Tab keyup on macOS).
 *
 * @public - exported for type usage. Obtain an instance via
 * `HotkeyManager.getKeyStateTracker()`.
 * @since 0.1.0
 */
export default class KeyStateTracker {
  /** Held key → press count. An entry exists only while held; insertion order is first-press order. */
  private _heldKeyCounts: Map<string, number> = new Map();
  private _heldByCode: Map<string, string> = new Map();
  private _platform: Platform;
  private _changeCallback: ((keys: readonly string[]) => void) | null = null;

  /**
   * @internal - Do not instantiate directly. Use `HotkeyManager.getKeyStateTracker()`.
   */
  constructor(platform: Platform, token: symbol) {
    if (token !== INTERNAL_TOKEN) {
      throw new Error("KeyStateTracker cannot be instantiated directly. Use HotkeyManager.getKeyStateTracker().");
    }
    this._platform = platform;
  }

  /**
   * Get a snapshot of currently held keys.
   *
   * Returns a new array on each call, so callers can safely iterate and cache
   * it without mutating the internal tracker state.
   *
   * @since 0.1.0
   */
  getHeldKeys(): readonly string[] {
    return Array.from(this._heldKeyCounts.keys());
  }

  /**
   * Check whether a specific key is currently held.
   *
   * @param key - KeyboardEvent.key name to check (e.g. "Control", "a").
   * @since 0.1.0
   */
  isKeyHeld(key: string): boolean {
    return this._heldKeyCounts.has(key);
  }

  /**
   * Whether a key with this `KeyboardEvent.code` is currently held.
   * @internal Read by EventDispatcher's AltGr guard.
   */
  isCodeHeld(code: string): boolean {
    return this._heldByCode.has(code);
  }

  /**
   * Set a callback that fires whenever the held keys change.
   *
   * Pass `null` to remove a previously registered callback.
   *
   * @since 0.1.0
   */
  setChangeCallback(callback: ((keys: readonly string[]) => void) | null): void {
    this._changeCallback = callback;
  }

  /**
   * Process a keydown event - maps `code` to `key`, ref-counts held keys.
   * Called by EventDispatcher in capture after checking ownership.
   * @internal
   */
  processKeyDown(event: KeyboardEvent): void {
    const released = this._releaseStaleModifiers(event);
    if (this._recordKeyDown(event) || released) this._notifyChange();
  }

  private _recordKeyDown({ key, code }: KeyboardEvent): boolean {
    if (!code) return !this._heldKeyCounts.has(key) && this._incrementHeldKey(key);

    const previousKey = this._heldByCode.get(code);
    if (previousKey === key) return false;
    this._heldByCode.set(code, key);
    const removed = previousKey !== undefined && this._decrementHeldKey(previousKey);
    return this._incrementHeldKey(key) || removed;
  }

  /**
   * Process a keyup event - decrements ref-count.
   * Called by EventDispatcher.
   * @internal
   */
  processKeyUp(event: KeyboardEvent): void {
    const released = this._releaseStaleModifiers(event);
    if (this._recordKeyUp(event) || released) this._notifyChange();
  }

  private _recordKeyUp({ key, code }: KeyboardEvent): boolean {
    // macOS swallows non-modifier keyups during Cmd shortcuts (e.g. Cmd+Tab).
    const cleared = this._platform === Platform.Mac && key === "Meta" && this._clearNonModifierKeys();
    if (code) {
      const pressed = this._heldByCode.get(code);
      // A duplicate release must not decrement another code with the same key.
      if (pressed === undefined) return cleared;
      this._heldByCode.delete(code);
      return this._decrementHeldKey(pressed) || cleared;
    }

    // Without a physical code, Shift may have changed the case since keydown.
    if (key.length === 1 && !this._heldKeyCounts.has(key)) {
      key = key === key.toLowerCase() ? key.toUpperCase() : key.toLowerCase();
    }
    return this._decrementHeldKey(key) || cleared;
  }

  /**
   * Process a blur event (window lost focus) - clears all held keys.
   * Called by EventDispatcher.
   * @internal
   */
  processBlur(): void {
    this._heldByCode.clear();
    if (this._heldKeyCounts.size === 0) return;
    this._heldKeyCounts.clear();
    this._notifyChange();
  }

  /**
   * Reset all state and clear callbacks.
   * @internal - Called by EventDispatcher.destroy(), not by consumers.
   */
  destroy(): void {
    this._heldKeyCounts.clear();
    this._heldByCode.clear();
    this._changeCallback = null;
  }

  /**
   * Drops held modifier codes a trusted event reports as up, recovering from a keyup
   * lost to an OS shortcut or focus change. The event's own code is left to the
   * regular press/release path.
   */
  private _releaseStaleModifiers(event: KeyboardEvent): boolean {
    if (!event.isTrusted) return false;
    const down: Record<string, boolean> = {
      Alt: event.altKey || event.getModifierState("AltGraph"),
      Control: event.ctrlKey,
      Shift: event.shiftKey,
      Meta: event.metaKey,
    };
    let changed = false;
    for (const [code, key] of this._heldByCode) {
      const modifier = Object.hasOwn(MODIFIER_CODE_TO_NAME, code) ? MODIFIER_CODE_TO_NAME[code] : undefined;
      if (!modifier || code === event.code || down[modifier]) continue;
      this._heldByCode.delete(code);
      changed = this._decrementHeldKey(key) || changed;
    }
    return changed;
  }

  private _clearNonModifierKeys(): boolean {
    let changed = false;

    for (const held of this._heldKeyCounts.keys()) {
      if (MODIFIER_KEYS.has(held)) continue;
      changed = this._heldKeyCounts.delete(held) || changed;
    }

    for (const [code, held] of this._heldByCode) {
      if (!MODIFIER_KEYS.has(held)) {
        this._heldByCode.delete(code);
      }
    }

    return changed;
  }

  private _incrementHeldKey(key: string): boolean {
    const current = this._heldKeyCounts.get(key) ?? 0;
    this._heldKeyCounts.set(key, current + 1);
    return current === 0;
  }

  private _decrementHeldKey(key: string): boolean {
    const current = this._heldKeyCounts.get(key);
    if (!current) return false;

    if (current > 1) {
      this._heldKeyCounts.set(key, current - 1);
      return false;
    }

    return this._heldKeyCounts.delete(key);
  }

  private _notifyChange(): void {
    if (this._changeCallback) {
      invokeCallback(
        () => this._changeCallback?.(this.getHeldKeys()),
        "KeyStateTracker change callback",
        LOG_COMPONENT,
      );
    }
  }
}
