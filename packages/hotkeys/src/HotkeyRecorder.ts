import { observeRejection } from "./internal/callbacks";
import { hasNoModifiers } from "./internal/constants";
import { INTERNAL_TOKEN } from "./internal/internal-token";
import { keyboardEventToHotkey } from "./internal/parse";
import type EventDispatcher from "./internal/event-dispatcher";

/**
 * Options for the HotkeyRecorder.
 *
 * @since 0.1.0
 */
export interface HotkeyRecorderOptions {
  /** Called when a hotkey is successfully recorded. Empty string means "cleared" (Backspace/Delete). */
  onRecord: (hotkey: string) => void;
  /** Called on explicit cancellation, Escape, Tab or loss of app focus or activation. */
  onCancel?: () => void;
  /**
   * Allow recording unclaimed Tab or Shift+Tab on a non-editable control.
   * By default either key cancels recording and moves focus normally.
   * @default false
   */
  recordTab?: boolean;
}

/**
 * Create a recorder with `manager.createRecorder()`, then call `start()` to
 * capture one unclaimed shortcut. Starting a session resets pending sequences.
 * Plain Escape or Tab cancels by default. Backspace and Delete clear the binding.
 *
 * @since 0.1.0
 */
export default class HotkeyRecorder {
  private _options: HotkeyRecorderOptions | null;
  /** Null once the recorder or its manager is destroyed. */
  private _dispatcher: EventDispatcher | null;

  /**
   * @internal - Do not instantiate directly. Use `HotkeyManager.createRecorder()`.
   */
  constructor(options: HotkeyRecorderOptions, dispatcher: EventDispatcher, token: symbol) {
    if (token !== INTERNAL_TOKEN) {
      throw new Error("HotkeyRecorder cannot be instantiated directly. Use HotkeyManager.createRecorder().");
    }
    this._options = options;
    this._dispatcher = dispatcher;
    dispatcher.trackRecorder(this);
  }

  /**
   * Start recording while the manager is active. Starting a recorder detaches any other active recorder.
   * Focused controls keep their activation and navigation keys, including Enter and Space on a button.
   *
   * @since 0.1.0
   */
  start(): void {
    this._dispatcher?.startRecording(this);
  }

  /**
   * Stop recording silently (no callbacks).
   *
   * @since 0.1.0
   */
  stop(): void {
    this._dispatcher?.stopRecording(this);
  }

  /**
   * Cancel recording - calls onCancel if provided.
   * No-op if the recorder is not currently recording (including when destroyed).
   *
   * @since 0.1.0
   */
  cancel(): void {
    if (!this.isRecording) return;
    this.stop();
    observeRejection(this._options?.onCancel?.(), "Recorder onCancel", "ui5.hotkeys.HotkeyRecorder");
  }

  /**
   * Whether the recorder is currently listening for input.
   *
   * @since 0.1.0
   */
  get isRecording(): boolean {
    return this._dispatcher?.isRecording(this) ?? false;
  }

  /**
   * Whether the recorder has been destroyed.
   *
   * @since 0.1.0
   */
  get isDestroyed(): boolean {
    return this._dispatcher === null;
  }

  /**
   * Destroy the recorder. Stops recording and prevents restart.
   *
   * @since 0.1.0
   */
  destroy(): void {
    if (this.isDestroyed) return;
    this.stop();
    this._dispatcher?.untrackRecorder(this);
    this._dispatcher = null;
    this._options = null;
  }

  /** @internal */
  get recordTab(): boolean {
    return this._options?.recordTab === true;
  }

  /**
   * Intercept a keydown event during recording.
   * Returns true to consume the event and block further dispatch.
   *
   * @since 0.1.0
   */
  onKeyDown(event: KeyboardEvent): boolean {
    if (!this.isRecording || this._dispatcher?.shouldIgnoreKey(event)) return false;

    const key = event.key;
    const noModifiers = hasNoModifiers(event);

    // A dialog keeps its own close action.
    if (key === "Escape" && noModifiers) {
      this.cancel();
      return true;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    if ((key === "Backspace" || key === "Delete") && noModifiers) {
      this._stopAndRecord("");
      return true;
    }

    const hotkey = keyboardEventToHotkey(event);
    if (hotkey !== null) {
      this._stopAndRecord(hotkey);
    }

    return true;
  }

  /**
   * Called when another recorder takes over or the manager is destroyed.
   *
   * @since 0.1.0
   */
  onDetached(): void {}

  /** Stop before calling user code so onRecord can start another session. */
  private _stopAndRecord(hotkey: string): void {
    this.stop();
    observeRejection(this._options?.onRecord(hotkey), "Recorder onRecord", "ui5.hotkeys.HotkeyRecorder");
  }
}
