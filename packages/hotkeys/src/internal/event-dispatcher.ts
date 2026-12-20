import Log from "sap/base/Log";
import { Platform } from "../library";
import { invokeCallback } from "./callbacks";
import { isNonActionKeyEvent } from "./constants";
import { INTERNAL_TOKEN } from "./internal-token";
import type HotkeyRecorder from "../HotkeyRecorder";
import FocusFallbackTracker from "./FocusFallbackTracker";
import KeyStateTracker from "../KeyStateTracker";
import EventOwnership from "./event-ownership";
import { isControlShortcut, isReservedShortcut } from "./native-keys";
import { getEventTarget, isInputElement } from "./dom";
import type { HotkeyManagerOptions, KeyboardDispatchGuard } from "../types";
import type { SkipInfo } from "./skip-reason";

const LOG_COMPONENT = "ui5.hotkeys.EventDispatcher";

function isPlainEscape(event: KeyboardEvent): boolean {
  return event.key === "Escape" && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

/** Snapshot taken before control handlers can change the set of live shortcuts. */
export interface PressSnapshot {
  revision: number;
  sequenceRevision: number;
  hasOverrides: boolean;
  /** Shared by the capture and bubble passes, so an Escape fallback is consumed only once. */
  path?: EventTarget[];
  skipInfo?: SkipInfo;
}

interface HotkeyDispatchHandler {
  snapshot(): PressSnapshot;
  dispatch(event: KeyboardEvent, press: PressSnapshot, override: boolean): boolean;
  resetSequences(): void;
  emitSuspended(event: KeyboardEvent): void;
}

class DispatchGuard implements KeyboardDispatchGuard {
  constructor(
    private _owner: EventDispatcher | null,
    readonly reason: string,
  ) {}

  release(): void {
    this._owner?._releaseGuard(this);
    this._owner = null;
  }

  get isActive(): boolean {
    return this._owner !== null;
  }

  invalidate(): void {
    this._owner = null;
  }
}

/**
 * Centralized keyboard event dispatcher.
 *
 * Observe key state in capture. Except for explicit overrides, wait for the
 * event to bubble past the shell, UI5 commands and the focused control.
 *
 * Instantiated and owned by HotkeyManager.
 *
 * @internal - not part of the public API.
 */
export default class EventDispatcher {
  readonly focusFallback: FocusFallbackTracker;
  private readonly _ownership: EventOwnership;
  private readonly _keyStateTracker: KeyStateTracker;
  private _active = true;
  // A control may stop propagation before bubble, and trusted browser events run
  // a microtask checkpoint between capture and bubble (so queueMicrotask cannot
  // clear this). WeakRef lets _bubbling keep press alive only for the live event.
  private _press: WeakRef<PressSnapshot> | null = null;
  private readonly _bubbling = new WeakMap<KeyboardEvent, PressSnapshot>();
  private readonly _recordedKeys = new Set<string>();

  private readonly _guards = new Set<DispatchGuard>();
  private readonly _recorders = new Set<HotkeyRecorder>();
  private _recorder: HotkeyRecorder | null = null;
  private readonly _listenerAbort = new AbortController();

  constructor(
    private readonly _handler: HotkeyDispatchHandler,
    private readonly _platform: Platform,
    options: HotkeyManagerOptions,
  ) {
    this._ownership = new EventOwnership(options);
    this._keyStateTracker = new KeyStateTracker(_platform, INTERNAL_TOKEN);
    const { signal } = this._listenerAbort;
    this.focusFallback = new FocusFallbackTracker(signal, (event) => this._acceptsFocus(event));

    window.addEventListener("keydown", this._onCapture.bind(this), { capture: true, signal });
    window.addEventListener("keydown", this._onKeyDown.bind(this), { signal });
    window.addEventListener("keyup", this._onKeyUp.bind(this), { capture: true, signal });
    window.addEventListener("blur", this._onBlur.bind(this), { signal });
    if (this._ownership.trackInteractions) {
      window.addEventListener(
        "pointerdown",
        (event) => {
          if (this._canListen && !this._ownership.owns(event)) this._clearState();
        },
        { capture: true, signal },
      );
    }
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "hidden") this._onBlur();
      },
      { signal },
    );
  }

  get keyStateTracker(): KeyStateTracker {
    return this._keyStateTracker;
  }

  get active(): boolean {
    return this._active && !this.destroyed;
  }

  get destroyed(): boolean {
    return this._listenerAbort.signal.aborted;
  }

  private get _canListen(): boolean {
    return this.active && document.visibilityState !== "hidden";
  }

  setActive(active: boolean): void {
    if (active === this._active) return;
    this._active = active;
    if (!active) this._onBlur();
  }

  /** Losing the app or changing scope ends both the current press and all pending sequences. */
  interrupt(): void {
    this._press = null;
    this._handler.resetSequences();
  }

  isCurrent(press: PressSnapshot): boolean {
    return this.active && this._press?.deref() === press;
  }

  private _acceptsFocus(event: FocusEvent): boolean {
    if (!this._canListen) return false;
    if (this._ownership.owns(event)) return true;
    if (event.type === "focusin") this._clearState();
    return false;
  }

  // ──────────────────────────────────────────────
  // Suspend guard API
  // ──────────────────────────────────────────────

  /**
   * Suspend chord and sequence dispatch until all guards have been released.
   *
   * Acquiring a guard interrupts the press. While a guard is held, an
   * otherwise dispatchable key emits the `Suspended` reason.
   *
   * @param reason - Debug-only metadata (no runtime behavior change).
   */
  suspendDispatch(reason?: string): KeyboardDispatchGuard {
    const guard = new DispatchGuard(this, reason ?? "");
    this._guards.add(guard);
    this.interrupt();
    Log.debug(
      `Dispatch suspended (reason: "${guard.reason}", active guards: ${this._guards.size})`,
      undefined,
      LOG_COMPONENT,
    );
    return guard;
  }

  isDispatchSuspended(): boolean {
    return this._guards.size > 0;
  }

  /**
   * Called by DispatchGuard.release() - removes the guard from the set.
   * @internal
   */
  _releaseGuard(guard: DispatchGuard): void {
    this._guards.delete(guard);
    Log.debug(`Dispatch guard released (remaining: ${this._guards.size})`, undefined, LOG_COMPONENT);
  }

  // ──────────────────────────────────────────────
  // Recording
  // ──────────────────────────────────────────────

  trackRecorder(recorder: HotkeyRecorder): void {
    this._recorders.add(recorder);
  }

  untrackRecorder(recorder: HotkeyRecorder): void {
    this._recorders.delete(recorder);
  }

  startRecording(recorder: HotkeyRecorder): void {
    if (!this._canListen || this._recorder === recorder) return;
    this.interrupt();
    const previous = this._recorder;
    this._recorder = recorder;
    if (previous) {
      Log.warning("Replacing active recorder", undefined, LOG_COMPONENT);
      invokeCallback(() => previous.onDetached(), "Recorder onDetached", LOG_COMPONENT);
    }
  }

  stopRecording(recorder: HotkeyRecorder): void {
    if (this._recorder === recorder) this._recorder = null;
  }

  isRecording(recorder: HotkeyRecorder): boolean {
    return this._recorder === recorder;
  }

  // ──────────────────────────────────────────────
  // Lifecycle
  // ──────────────────────────────────────────────

  destroy(): void {
    this._listenerAbort.abort();
    this._press = null;
    this._recordedKeys.clear();
    this._ownership.destroy();
    this.focusFallback.reset();

    for (const guard of this._guards) {
      guard.invalidate();
    }
    this._guards.clear();

    const previous = this._recorder;
    this._recorder = null;
    if (previous) invokeCallback(() => previous.onDetached(), "Recorder onDetached", LOG_COMPONENT);
    // Each recorder removes itself from the set on destruction.
    for (const recorder of this._recorders) recorder.destroy();

    this._keyStateTracker.destroy();
  }

  // ──────────────────────────────────────────────
  // DOM events
  // ──────────────────────────────────────────────

  private _onCapture(event: KeyboardEvent): void {
    if (!this._canListen) return;
    if (!this._ownership.owns(event)) {
      this._clearState();
      return;
    }

    // An earlier press stopped before window bubble. It must break a sequence
    // even if the native handler only called stopPropagation().
    if (this._press) this.interrupt();
    const press = this._handler.snapshot();
    this._press = new WeakRef(press);
    this._keyStateTracker.processKeyDown(event);
    if (!this.isCurrent(press)) return;
    if (this.shouldIgnoreKey(event)) {
      this._press = null;
      return;
    }
    if (this._recorder && isPlainEscape(event)) {
      // The dialog may consume Escape before window bubble. End the recording
      // here without cancelling the dialog's own close action.
      this.interrupt();
      this._cancelRecording();
      return;
    }
    if (event.defaultPrevented || event.cancelBubble) {
      this.interrupt();
      return;
    }

    if (this._processOverride(event, press)) {
      this.interrupt();
      return;
    }
    if (isReservedShortcut(event, this._ownership.inLaunchpad) && !this._recordableTab(event)) {
      this.interrupt();
      if (event.key === "Tab") this._cancelRecording();
      return;
    }
    this._bubbling.set(event, press);
  }

  private _processOverride(event: KeyboardEvent, press: PressSnapshot): boolean {
    const key = event.code || event.key;
    // A new physical press also recovers from a lost keyup.
    if (!event.repeat) this._recordedKeys.delete(key);
    if (!press.hasOverrides || this._recorder || this._recordedKeys.has(key) || this.isDispatchSuspended())
      return false;
    return this._handler.dispatch(event, press, true) || !this.isCurrent(press);
  }

  /** Even an opted-in Tab recording waits for the control's own handlers. */
  private _recordableTab(event: KeyboardEvent): boolean {
    if (event.key !== "Tab" || isInputElement(getEventTarget(event))) return false;
    return this._recorder?.recordTab === true || this._recordedKeys.has(event.code || event.key);
  }

  private _onKeyDown(event: KeyboardEvent): void {
    const press = this._bubbling.get(event);
    this._bubbling.delete(event);
    if (!press || !this.isCurrent(press)) return;
    try {
      if (event.defaultPrevented || event.cancelBubble || isControlShortcut(event)) {
        this.interrupt();
        return;
      }
      if (this._recordKey(event)) return;
      if (this.isDispatchSuspended()) {
        this._handler.emitSuspended(event);
        return;
      }
      this._handler.dispatch(event, press, false);
    } finally {
      if (this.isCurrent(press)) this._press = null;
    }
  }

  private _recordKey(event: KeyboardEvent): boolean {
    const key = event.code || event.key;
    const recorded = this._recordedKeys.has(key);
    if (recorded) {
      if (isInputElement(getEventTarget(event))) return true;
      event.preventDefault();
      event.stopImmediatePropagation();
      return true;
    }
    if (!this._recorder) return false;
    if (event.repeat || isInputElement(getEventTarget(event))) return true;
    try {
      if (!this._recorder.onKeyDown(event)) return false;
    } catch (error) {
      Log.error("Recorder onKeyDown threw", error instanceof Error ? error : String(error), LOG_COMPONENT);
      event.preventDefault();
    }
    if (this.active) this._recordedKeys.add(key);
    this._handler.resetSequences();
    return true;
  }

  private _cancelRecording(): void {
    try {
      this._recorder?.cancel();
    } catch (error) {
      Log.error("Recorder cancellation threw", String(error), LOG_COMPONENT);
    }
  }

  private _onKeyUp(event: KeyboardEvent): void {
    if (!this._canListen) return;
    this._recordedKeys.delete(event.code || event.key);
    this._keyStateTracker.processKeyUp(event);
  }

  private _onBlur(): void {
    this._ownership.reset();
    this._clearState();
  }

  /** On a shell interaction clear the app's state, but remember who last had focus. */
  private _clearState(): void {
    this.interrupt();
    this.focusFallback.reset();
    this._recordedKeys.clear();
    this._cancelRecording();
    this._keyStateTracker.processBlur();
  }

  /** IME composition, bare modifiers and Windows AltGr are text input, never shortcuts. */
  shouldIgnoreKey(event: KeyboardEvent): boolean {
    if (isNonActionKeyEvent(event)) return true;

    return (
      this._platform === Platform.Windows &&
      (event.getModifierState("AltGraph") ||
        (event.ctrlKey && event.altKey && this._keyStateTracker.isCodeHeld("AltRight")))
    );
  }
}
