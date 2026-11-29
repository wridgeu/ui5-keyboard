import { detectKeyboardType } from "./keyboard-type-detector.js";
import { composedContains, getDeepActiveElement, getElementByIdInScope } from "./dom-utils.js";
import { NativeInputModeSuppression } from "./native-inputmode-suppression.js";
import type { KeyboardType } from "../types.js";

/** Why the active target was set; drives focusout cleanup policy. */
export type TargetSource = "autoShow" | "explicit";

/**
 * Who last set keyboardType. An explicit value ("explicit") claims the property and
 * holds auto-type detection off until `resetKeyboardType()`. "auto:VALUE" is a
 * detection result `_setKeyboardTypeInternal` tagged for VALUE, and "reset" is
 * `resetKeyboardType()` handing the property back; neither claims it, and both fold
 * to "unset" in `onInvalidation` before `keyboard-type-change` fires, so a listener
 * that sets the type synchronously can claim it. An invalid value falls back to the
 * default without claiming.
 */
export type KeyboardTypeSource = "unset" | "explicit" | "reset" | `auto:${string}`;

/**
 * The host keyboard element. Live element/property state (visibility, the
 * docked/autoShow/autoType flags, keyboard type, shadow root, containment) is
 * read directly off it, with no accessor wrappers.
 */
export type AutoShowHost = HTMLElement & {
  readonly disabled: boolean;
  readonly docked: boolean;
  readonly autoShow: boolean;
  readonly autoType: boolean;
  /** Public `open` getter; a closed docked keyboard does not block peers. */
  readonly open: boolean;
  readonly keyboardType: `${KeyboardType}`;
};

/**
 * Bridge to the host's private state and behaviors that have no 1:1 element
 * equivalent: reading the active target / controls / keyboard-type provenance,
 * and the actions that delegate back to the control so the events and every
 * resource bound to the target stay on it.
 */
export interface AutoShowBridge {
  getTargetElement(): HTMLInputElement | HTMLTextAreaElement | null;
  getTargetSource(): TargetSource;
  getControlsList(): string[];
  getKeyboardTypeSource(): KeyboardTypeSource;
  resolveInputFrom(el: HTMLElement): HTMLInputElement | HTMLTextAreaElement | null;
  setKeyboardTypeInternal(value: `${KeyboardType}`): void;
  /** The host's one target transition: composition, shift, inputmode claim, physical keys, event. */
  retarget(el: HTMLInputElement | HTMLTextAreaElement | null, source: TargetSource): void;
  show(): void;
  close(): void;
}

/**
 * Owns auto-show: while `docked` and `autoShow` are on, document-level
 * focusin/focusout listeners open the keyboard for a focused input it claims
 * and close it (deferred one frame) when focus leaves to a non-claimed target.
 *
 * Multi-keyboard isolation lives here too: a live registry of controllers lets
 * one instance avoid claiming an input another keyboard already targets. The
 * host registers/unregisters its controller in step with its own connected
 * lifecycle.
 */
export class AutoShowController {
  /** All live keyboards' controllers, for cross-instance claim checks. */
  private static readonly _participants = new Set<AutoShowController>();

  private _abort: AbortController | null = null;
  private _deferredCloseId: number | null = null;

  private readonly _onFocusIn = this._onDocumentFocusIn.bind(this);
  private readonly _onFocusOut = this._onDocumentFocusOut.bind(this);

  constructor(
    private readonly _host: AutoShowHost,
    private readonly _bridge: AutoShowBridge,
  ) {}

  /** Join the cross-instance claim registry (call from the host's connect). */
  register(): void {
    AutoShowController._participants.add(this);
  }

  /** Leave the claim registry and cancel any pending deferred close. */
  unregister(): void {
    AutoShowController._participants.delete(this);
    this.cancelPendingClose();
  }

  /** Drop the close a focusout deferred to the next frame, if one is pending. */
  cancelPendingClose(): void {
    if (this._deferredCloseId !== null) {
      cancelAnimationFrame(this._deferredCloseId);
      this._deferredCloseId = null;
    }
  }

  /** Bind or unbind the document focus listeners to match docked + autoShow. */
  sync(): void {
    if (this._host.autoShow && this._host.docked) {
      if (this._abort) return;
      this._abort = new AbortController();
      const { signal } = this._abort;
      document.addEventListener("focusin", this._onFocusIn, { capture: true, signal });
      document.addEventListener("focusout", this._onFocusOut, { capture: true, signal });
    } else {
      this.teardown();
    }
  }

  /** Unbind the focus listeners and drop any pending deferred close. */
  teardown(): void {
    this._abort?.abort();
    this._abort = null;
    this.cancelPendingClose();
  }

  private _onDocumentFocusIn(e: FocusEvent): void {
    const inputEl = this._resolveAutoShowTarget(e);
    if (!inputEl) return;

    this._detectKeyboardType(inputEl);
    this._bridge.retarget(inputEl, "autoShow");
    this.cancelPendingClose();
    if (!this._host.open) this._bridge.show();
  }

  /**
   * The editable element a document focusin should auto-show for, or `null`
   * when this keyboard has to leave it alone.
   */
  private _resolveAutoShowTarget(e: FocusEvent): HTMLInputElement | HTMLTextAreaElement | null {
    if (this._host.disabled || !this._host.docked || !this._host.autoShow) return null;

    const path = typeof e.composedPath === "function" ? e.composedPath() : [];
    if (path.includes(this._host)) return null;
    const deepest = path.find((n): n is HTMLElement => n instanceof HTMLElement) ?? null;
    const target = deepest ?? (e.target instanceof HTMLElement ? e.target : null);
    if (!target) return null;
    if (path.length === 0 && composedContains(this._host, target)) return null;

    const inputEl = this._bridge.resolveInputFrom(target);
    if (!inputEl) return null;
    if (this._isTargetOfOther(inputEl)) return null;

    const ids = this._bridge.getControlsList();
    if (ids.length > 0 && !this._matchesControls(target, ids)) return null;
    return inputEl;
  }

  /**
   * Detects the keyboard type from the authored markup, read beneath the
   * inputmode="none" this or another keyboard wrote to suppress the native one.
   */
  private _detectKeyboardType(inputEl: HTMLInputElement | HTMLTextAreaElement): void {
    if (!this._host.autoType || this._bridge.getKeyboardTypeSource() === "explicit") return;
    const detected = detectKeyboardType(inputEl, NativeInputModeSuppression.authoredInputMode(inputEl));
    if (detected !== this._host.keyboardType) {
      this._bridge.setKeyboardTypeInternal(detected);
    }
  }

  private _onDocumentFocusOut(_e: FocusEvent): void {
    if (!this._host.autoShow) return;

    this.cancelPendingClose();

    this._deferredCloseId = requestAnimationFrame(() => {
      this._deferredCloseId = null;
      if (!this._host.isConnected) return;
      const active = getDeepActiveElement();

      if (composedContains(this._host, active)) return;
      if (active instanceof HTMLElement) {
        const inputEl = this._bridge.resolveInputFrom(active);
        if (inputEl && !this._isTargetOfOther(inputEl)) {
          const ids = this._bridge.getControlsList();
          if (ids.length === 0 || this._matchesControls(active, ids)) return;
        }
      }

      if (this._host.open) this._bridge.close();
      if (this._bridge.getTargetSource() === "autoShow") {
        this._bridge.retarget(null, "explicit");
      }
    });
  }

  private _isTargetOfOther(inputEl: HTMLElement): boolean {
    for (const peer of AutoShowController._participants) {
      if (peer === this) continue;
      if (!peer._isAutoShowParticipationActive()) continue;
      if (peer._bridge.getTargetElement() === inputEl) return true;
      // `controls` is a comma-separated list, and every id on it is a claim: the
      // peer's active target is only set once one of them takes focus, so before
      // that the list is the only statement of ownership there is.
      for (const id of peer._bridge.getControlsList()) {
        const el = getElementByIdInScope(peer._host, id);
        if (!el) continue;
        if (el === inputEl || peer._bridge.resolveInputFrom(el) === inputEl) return true;
      }
    }
    return false;
  }

  /**
   * Returns true when this instance should participate in auto-show claim checks.
   * Hidden, disabled, or disconnected keyboards must not block other keyboards
   * from claiming inputs.
   */
  private _isAutoShowParticipationActive(): boolean {
    if (this._host.disabled) return false;
    if (!this._host.isConnected) return false;
    // A docked keyboard that is closed hides via an inner shadow-DOM class
    // (visibility:hidden + transform), but the host element still reports
    // client rects. Exclude it explicitly so it does not block other keyboards.
    if (this._host.docked && !this._host.open) return false;
    return this._host.getClientRects().length > 0;
  }

  /**
   * Checks whether the focused element (or a close ancestor) matches one
   * of the configured controls.
   *
   * Supports:
   * - Exact DOM id match (plain HTML)
   * - UI5-style prefixed IDs: walks up the DOM and strips the view prefix
   *   (`*--`) from each ancestor's id, matching the unprefixed control id
   *   (e.g. `"container-app---view--myInput"` matches `"myInput"`)
   */
  private _matchesControls(el: HTMLElement, ids: string[]): boolean {
    let current: HTMLElement | null = el;
    // Walk up at most 5 levels: input → inner wrapper → control root (+ margin for deeper UI5 nesting)
    for (let i = 0; i < 5 && current; i++) {
      const domId = current.id;
      if (domId) {
        if (ids.includes(domId)) return true;
        // Strip UI5 view prefix: everything up to and including the last "--"
        const sepIdx = domId.lastIndexOf("--");
        if (sepIdx !== -1 && ids.includes(domId.slice(sepIdx + 2))) return true;
      }
      const root = current.getRootNode();
      current =
        current.parentElement ?? (root instanceof ShadowRoot && root.host instanceof HTMLElement ? root.host : null);
    }
    return false;
  }
}
