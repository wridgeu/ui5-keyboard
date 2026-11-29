import Element from "sap/ui/core/Element";
import { KIOSK_KEYBOARD_DOM } from "./dom-contract";
import { keyPositionOf, type KeyPosition } from "./dom";
import { NativeDispatchableKeyNames } from "../library";
import { isDispatchedFKey } from "./fkey-controller";
import type { ShiftState } from "./shift-state";

/** Maps non-derivable KeyboardEvent.key names to special-key data-key values. */
const KEY_TO_DATA_KEY = new Map<string, string>([
  ["Shift", "{shift}"],
  ["Backspace", "{backspace}"],
  ["Enter", "{enter}"],
  ["Delete", "{backspace}"], // virtual keyboard has no separate Delete - highlight Backspace
]);

/** Native-dispatchable keys (F1-F12, arrows, Home/End/PgUp/PgDn). */
const NATIVE_DISPATCHABLE = new Set<string>(NativeDispatchableKeyNames);

/**
 * Resolves a KeyboardEvent.key name to its data-key attribute value.
 * Native-dispatchable keys are derived dynamically from the allowlist.
 */
function resolveDataKey(key: string): string | undefined {
  return KEY_TO_DATA_KEY.get(key) ?? (NATIVE_DISPATCHABLE.has(key) ? `{fkey:${key}}` : undefined);
}

/**
 * The held key's grid position plus its value: a layout change re-seats the grid,
 * and the mirror belongs only on a keycap still carrying the held key's value.
 */
export type HighlightedKey = KeyPosition & { readonly value: string };

interface PhysicalKeyHighlightHost {
  getDomRef(): globalThis.Element | null;
  getEnabled(): boolean;
}

/**
 * The keydown/keyup event a UI5 event delegate receives: the framework's own
 * fixed event, carrying the native one it was built from in `originalEvent`.
 */
interface DelegatedKeyboardEvent extends KeyboardEvent {
  readonly originalEvent?: KeyboardEvent;
}

/**
 * Mirrors the physical keyboard onto the on-screen keys: while a target input
 * is active, a UI5 event delegate on that input highlights the matching virtual
 * key on keydown/keyup and syncs shift/caps from the hardware keyboard.
 *
 * Owns the delegate object and the current target id so the control's
 * `_setActiveTarget`/`exit` only `attach`/`detach`.
 */
export default class PhysicalKeyHighlight {
  private readonly _delegation: {
    onkeydown: (event: DelegatedKeyboardEvent) => void;
    onkeyup: (event: DelegatedKeyboardEvent) => void;
  };
  private _targetId: string | null = null;
  private _highlightedKey: HighlightedKey | null = null;

  constructor(
    private readonly _host: PhysicalKeyHighlightHost,
    private readonly _shiftState: ShiftState,
  ) {
    this._delegation = {
      onkeydown: (event: DelegatedKeyboardEvent) => this._onPhysicalKey(event, true),
      onkeyup: (event: DelegatedKeyboardEvent) => this._onPhysicalKey(event, false),
    };
  }

  /** Attach the highlight delegate to a freshly resolved target control. */
  attach(control: Element, controlId: string): void {
    control.addEventDelegate(this._delegation);
    this._targetId = controlId;
  }

  /** Detach the highlight delegate from the current target (if any). */
  detach(): void {
    // A key still down when the target changes never delivers its keyup here,
    // so the highlight is dropped now rather than left for a later render to paint.
    this._clearHighlight();
    if (!this._targetId) return;
    const prev = Element.getElementById(this._targetId);
    if (prev) prev.removeEventDelegate(this._delegation);
    this._targetId = null;
  }

  /** Clear any active highlight (e.g. when the keyboard is disabled). */
  clearHighlight(): void {
    this._clearHighlight();
  }

  /**
   * Handles a physical keyboard event on the target input.
   * Syncs shift/capslock state from the physical keyboard and
   * delegates to visual key highlighting.
   */
  private _onPhysicalKey(event: DelegatedKeyboardEvent, down: boolean): void {
    if (!this._host.getEnabled()) return;
    // UI5 event delegation wraps the native event; unwrap to access
    // getModifierState which is not forwarded to the wrapper.
    const native = event.originalEvent ?? event;
    if (isDispatchedFKey(native)) return;

    this._highlightKey(event.key, down);
    const capsLock = typeof native.getModifierState === "function" && native.getModifierState("CapsLock");
    this._shiftState.syncFromPhysical(native.shiftKey, capsLock);
  }

  private _highlightKey(key: string, add: boolean): void {
    const dom = this._host.getDomRef();
    if (!dom) return;

    if (!add) {
      this._clearHighlight();
      return;
    }

    const mapped = resolveDataKey(key);
    const el =
      dom.querySelector(KIOSK_KEYBOARD_DOM.selectors.keyByValue(mapped ?? key)) ??
      (key.length === 1 ? dom.querySelector(KIOSK_KEYBOARD_DOM.selectors.keyByValue(key.toLowerCase())) : null) ??
      dom.querySelector(KIOSK_KEYBOARD_DOM.selectors.keyByShiftValue(key));
    if (el) {
      el.classList.add(KIOSK_KEYBOARD_DOM.classes.keyHighlight);
      const position = keyPositionOf(el);
      const value = el.getAttribute(KIOSK_KEYBOARD_DOM.attributes.key);
      this._highlightedKey = position && value !== null ? { ...position, value } : null;
    }
  }

  /**
   * Drop every highlight. When Shift releases before the character key, keyup
   * reports the unshifted value (e.g. "2" not "@"), so a targeted removal would
   * miss the shifted key's highlight.
   */
  private _clearHighlight(): void {
    this._host
      .getDomRef()
      ?.querySelectorAll<HTMLElement>(`.${KIOSK_KEYBOARD_DOM.classes.keyHighlight}`)
      .forEach((el) => el.classList.remove(KIOSK_KEYBOARD_DOM.classes.keyHighlight));
    this._highlightedKey = null;
  }

  /** The key the physical keyboard currently holds down. */
  getHighlightedKey(): HighlightedKey | null {
    return this._highlightedKey;
  }
}
