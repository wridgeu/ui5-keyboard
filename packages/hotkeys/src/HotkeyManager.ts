import BaseObject from "sap/ui/base/Object";
import Log from "sap/base/Log";
import { ConflictBehavior, GLOBAL_SCOPE, Platform, UnhandledReason } from "./library";
import RegistrationGroup from "./RegistrationGroup";
import SequenceManager from "./internal/SequenceManager";
import HotkeyRecorder from "./HotkeyRecorder";
import type { HotkeyRecorderOptions } from "./HotkeyRecorder";
import EventDispatcher from "./internal/event-dispatcher";
import type { PressSnapshot } from "./internal/event-dispatcher";
import { invokeCallback } from "./internal/callbacks";
import { INTERNAL_TOKEN } from "./internal/internal-token";
import { createRegistrationHandle } from "./internal/registration-handle";
import { applyChordOptions, CHORD_DEFAULTS, toRegistrationInfo } from "./internal/registration-options";
import { getEventTarget, isInputElement } from "./internal/dom";
import { parseHotkey, formatParsed, parseSequenceSteps } from "./internal/parse";
import RegistrationStore from "./internal/registration-store";
import ConflictResolver from "./internal/conflict-resolver";
import HotkeyMatcher, { type MatchContext } from "./internal/hotkey-matcher";
import { resolveRequiredScope, resolveScopeOrGlobal } from "./internal/scope";
import { detectPlatform } from "./internal/platform";
import { hasOpenPopup } from "./internal/runtime";
import { validateHotkey } from "./internal/validate";
import type {
  Hotkey,
  HotkeyCallback,
  HotkeyManagerOptions,
  HotkeyOptions,
  HotkeyRegistrationHandle,
  HotkeyRegistrationInfo,
  KeyboardDispatchGuard,
  KeyStateTrackerApi,
  ScopeHandle,
  UnhandledContext,
  UnhandledCallback,
} from "./types";
import type { HotkeyRegistration, ResolvedHotkeyOptions, ResolvedTarget } from "./internal/types";

const LOG_COMPONENT = "ui5.hotkeys.HotkeyManager";

/** Monotonic source of registration ids. Never repeats for the page lifetime. */
let idSeq = 0;

// JavaScript callers may pass a non-Element such as document. Keep the
// existing untargeted behavior for those values.
function resolveTarget(target: HotkeyOptions["target"]): ResolvedTarget {
  return typeof target === "function" || target instanceof Element ? target : null;
}

function resolveOptions(options?: HotkeyOptions): ResolvedHotkeyOptions {
  const resolved: ResolvedHotkeyOptions = {
    ...CHORD_DEFAULTS,
    scope: resolveScopeOrGlobal(options?.scope),
    conflictBehavior: options?.conflictBehavior ?? ConflictBehavior.Warn,
    target: resolveTarget(options?.target),
  };
  if (options) applyChordOptions(resolved, options);
  return resolved;
}

/** Scope IDs may repeat. Release the exact entry pushed by this caller. */
class ScopeEntry implements ScopeHandle {
  constructor(
    readonly id: string,
    private _remove: ((entry: ScopeEntry) => void) | null,
  ) {}

  get isActive(): boolean {
    return this._remove !== null;
  }

  release(): void {
    this._remove?.(this);
  }

  invalidate(): void {
    this._remove = null;
  }
}

/**
 * Keyboard shortcut manager for UI5 applications.
 *
 * Dispatches matching hotkeys to registered callbacks based on scope, input
 * state, and dialog state. Ordinary shortcuts run at window bubble after
 * UI5 commands and shell shortcuts. Only an explicit single-chord override
 * can run in capture. `destroy()` removes all listeners.
 *
 * @example
 * ```ts
 * import HotkeyManager from "ui5/hotkeys/HotkeyManager";
 *
 * // In Component.init():
 * const manager = new HotkeyManager({ component: this });
 *
 * manager.register("Mod+S", (event) => { ... }, {
 *   description: "Save",
 *   scope: "editor",
 * });
 * ```
 *
 * @since 0.1.0
 */
export default class HotkeyManager extends BaseObject {
  private _registrations: RegistrationStore = new RegistrationStore();
  /** Bottom entry is always the global scope. */
  private _scopeStack: ScopeEntry[] = [this._createScopeEntry(GLOBAL_SCOPE)];
  private _platform: Platform;
  private _groups: Set<RegistrationGroup> = new Set();
  private _revision = 0;
  private _isPopoverBlocking: HotkeyManagerOptions["isPopoverBlocking"];

  private _unhandledCallback: UnhandledCallback | null = null;

  private _dispatcher: EventDispatcher;

  // Created on first sequence registration.
  private _sequenceManager: SequenceManager | null = null;

  private _conflictResolver: ConflictResolver;
  private _matcher: HotkeyMatcher;

  /**
   * Create a new HotkeyManager instance.
   *
   * Typically created once in `Component.init()` and destroyed in
   * `Component.exit()`. Controllers access it via
   * `getOwnerComponent().getHotkeyManager()`.
   *
   * @param platformOrOptions - Optional platform or host settings. In FLP, pass
   *   the owning UIComponent or an ownsEvent predicate. With neither, a manager
   *   created in a detected launchpad ignores events.
   * @since 0.1.0
   */
  constructor(platformOrOptions: Platform | HotkeyManagerOptions = {}) {
    super();
    const options = typeof platformOrOptions === "string" ? { platform: platformOrOptions } : platformOrOptions;
    this._platform = options.platform ?? detectPlatform();
    this._isPopoverBlocking = options.isPopoverBlocking;

    this._dispatcher = new EventDispatcher(
      {
        snapshot: () => ({
          revision: this._revision,
          sequenceRevision: this._sequenceManager?.revision ?? 0,
          hasOverrides: this._registrations.hasOverrides,
        }),
        dispatch: (event, press, override) => this._dispatch(event, press, override),
        resetSequences: () => this._sequenceManager?.reset(),
        emitSuspended: (event) => this._emitSuspended(event),
      },
      this._platform,
      options,
    );
    this._conflictResolver = new ConflictResolver(this._registrations);
    this._matcher = new HotkeyMatcher(this._registrations);

    Log.info("HotkeyManager initialized", undefined, LOG_COMPONENT);
  }

  private _assertAlive(method: string): void {
    if (this._dispatcher.destroyed) {
      throw new Error(`Cannot call ${method}() on a destroyed HotkeyManager`);
    }
  }

  // ──────────────────────────────────────────────
  // Registration
  // ──────────────────────────────────────────────

  /**
   * Register a keyboard shortcut.
   *
   * @param hotkey - The hotkey string (e.g., "Mod+S", "Ctrl+Shift+K", "Escape").
   * @param callback - Function to invoke when the hotkey matches.
   * @param options - Optional configuration.
   * @returns A handle for managing the registration lifecycle.
   * @since 0.1.0
   */
  register(hotkey: Hotkey, callback: HotkeyCallback, options?: HotkeyOptions): HotkeyRegistrationHandle {
    this._assertAlive("register");

    const sequenceSteps = parseSequenceSteps(hotkey);
    if (sequenceSteps) {
      return this._registerSequence(hotkey, sequenceSteps, callback, options);
    }

    const resolved = resolveOptions(options);
    const parsedHotkey = parseHotkey(hotkey, this._platform);
    const normalizedHotkey = formatParsed(parsedHotkey);
    const id = `hk_${++idSeq}`;

    this._conflictResolver.resolve(normalizedHotkey, resolved.scope, resolved.target, resolved.conflictBehavior);

    this._logValidationWarnings(normalizedHotkey);

    const registration: HotkeyRegistration = {
      id,
      revision: ++this._revision,
      overrideNative: options?.overrideNative === true,
      active: true,
      hotkey,
      normalizedHotkey,
      parsedHotkey,
      callback,
      options: resolved,
    };

    this._registrations.add(registration);

    Log.debug(
      `Registered hotkey "${normalizedHotkey}" (id: ${id}, scope: ${resolved.scope})`,
      undefined,
      LOG_COMPONENT,
    );

    return createRegistrationHandle(registration, {
      unregister: () => {
        if (this._registrations.remove(registration)) {
          Log.debug(`Unregistered hotkey "${normalizedHotkey}" (id: ${id})`, undefined, LOG_COMPONENT);
        }
      },
      setOptions: (newOptions) => {
        const opts = registration.options;
        // A target swap re-runs conflict resolution and re-indexes.
        if (newOptions.target !== undefined) {
          const nextTarget = resolveTarget(newOptions.target);
          if (opts.target !== nextTarget) {
            // A null target is a move into the scope's untargeted bucket,
            // which collides the same way an element bucket does.
            this._conflictResolver.resolve(
              registration.normalizedHotkey,
              opts.scope,
              nextTarget,
              opts.conflictBehavior,
              registration,
            );
            this._registrations.retarget(registration, nextTarget);
          }
        }
        applyChordOptions(opts, newOptions);
        registration.revision = ++this._revision;
      },
    });
  }

  /**
   * Create a registration group for collective lifecycle management.
   *
   * All registrations made through the group can be cleaned up with a single
   * `destroyAll()` call - ideal for controller `onExit()` cleanup.
   *
   * @since 0.1.0
   */
  createGroup(): RegistrationGroup {
    this._assertAlive("createGroup");
    const group = new RegistrationGroup(this, () => {
      this._groups.delete(group);
    });
    this._groups.add(group);
    return group;
  }

  // ──────────────────────────────────────────────
  // Suspend guard API
  // ──────────────────────────────────────────────

  /**
   * Suspend hotkey/sequence dispatch. Returns an RAII guard handle.
   *
   * While any guard is active, all hotkey and sequence callbacks are blocked,
   * including the sequence step of a keydown whose hotkey callback took the
   * guard. Acquiring a guard immediately resets pending sequences. Key state
   * tracking and recording continue. The guard does not cancel browser defaults.
   * Use setActive(false) for components leaving the foreground.
   *
   * @param reason - Optional debug metadata.
   * @since 0.1.0
   */
  suspendDispatch(reason?: string): KeyboardDispatchGuard {
    this._assertAlive("suspendDispatch");
    return this._dispatcher.suspendDispatch(reason);
  }

  /**
   * Whether dispatch is currently suspended (any guard active).
   *
   * @since 0.1.0
   */
  isDispatchSuspended(): boolean {
    return this._dispatcher.isDispatchSuspended();
  }

  /**
   * Deactivate a kept-alive component without unregistering its shortcuts.
   * Drops held keys, recording, focus history and sequence progress. Reactivation
   * preserves scopes and existing dispatch guards. Both transitions are idempotent.
   */
  setActive(active: boolean): void {
    this._assertAlive("setActive");
    this._dispatcher.setActive(active);
  }

  /** Whether the component can receive keyboard events, independently of dispatch guards. */
  isActive(): boolean {
    return this._dispatcher.active;
  }

  // ──────────────────────────────────────────────
  // Recorder factory
  // ──────────────────────────────────────────────

  /**
   * Create a HotkeyRecorder bound to this manager.
   *
   * @param options - Recorder callbacks (onRecord, onCancel).
   * @since 0.1.0
   */
  createRecorder(options: HotkeyRecorderOptions): HotkeyRecorder {
    this._assertAlive("createRecorder");
    return new HotkeyRecorder(options, this._dispatcher, INTERNAL_TOKEN);
  }

  // ──────────────────────────────────────────────
  // KeyStateTracker access
  // ──────────────────────────────────────────────

  /**
   * Access held-key state.
   *
   * The tracker is owned by the manager and shares its lifecycle - it is
   * created and destroyed automatically. Returns the consumer-facing
   * `KeyStateTrackerApi` interface; internal lifecycle methods
   * (`processKeyDown`, `destroy`, etc.) are not exposed.
   *
   * @since 0.1.0
   */
  getKeyStateTracker(): KeyStateTrackerApi {
    return this._dispatcher.keyStateTracker;
  }

  // ──────────────────────────────────────────────
  // Scope management
  // ──────────────────────────────────────────────

  /**
   * Push a new scope onto the stack. Hotkeys registered in this scope
   * become active, while non-global hotkeys in other scopes are paused.
   *
   * @returns A handle whose `release()` removes exactly this entry, wherever
   *   it sits in the stack by then.
   * @throws Error for the global scope, or for the scope that is already on top.
   * @since 0.1.0
   */
  pushScope(scopeId: string): ScopeHandle {
    this._assertAlive("pushScope");
    const normalized = this._resolvePushableScope(scopeId);

    if (this.getActiveScope() === normalized) {
      throw new Error(`Cannot push scope "${normalized}": it is already the active scope`);
    }

    const entry = this._createScopeEntry(normalized);
    this._scopeStack.push(entry);
    this._dispatcher.interrupt();
    Log.debug(`Pushed scope "${normalized}" (stack depth: ${this._scopeStack.length})`, undefined, LOG_COMPONENT);
    return entry;
  }

  /**
   * Remove the topmost stack entry with this scope id, wherever it sits.
   *
   * Entries above it stay in place, so a dialog closing after a route change
   * removes its own scope without disturbing the route's. When no entry has
   * this id (it was already released, popped or reset), the call logs a
   * warning and changes nothing.
   *
   * @param scopeId - The scope to remove.
   * @throws Error for the global scope, which cannot be popped.
   * @since 0.1.0
   */
  popScope(scopeId: string): void {
    this._assertAlive("popScope");
    const normalized = resolveRequiredScope(scopeId);
    if (normalized === GLOBAL_SCOPE) {
      throw new Error("Cannot pop the global scope");
    }

    const index = this.getScopeStack().lastIndexOf(normalized);
    if (index === -1) {
      Log.warning(`Cannot pop scope "${normalized}": it is not on the scope stack`, undefined, LOG_COMPONENT);
      return;
    }
    this._removeScopeEntry(this._scopeStack[index]!);
  }

  /**
   * Get the currently active scope (top of stack).
   *
   * @since 0.1.0
   */
  getActiveScope(): string {
    return this._scopeStack.at(-1)!.id;
  }

  /**
   * Get a snapshot of the current scope stack (bottom-to-top).
   *
   * The first element is always `GLOBAL_SCOPE`. Each subsequent entry
   * is a scope pushed via `pushScope()` or router integration.
   *
   * Returns a copy - mutating the array has no effect on the manager.
   *
   * @example
   * ```ts
   * manager.pushScope("editor");
   * manager.pushScope("dialog");
   * manager.getScopeStack(); // ["__global__", "editor", "dialog"]
   * ```
   *
   * @since 0.1.0
   */
  getScopeStack(): readonly string[] {
    return this._scopeStack.map((e) => e.id);
  }

  /**
   * Pop all non-global scopes, returning the stack to its initial state.
   *
   * Useful for centralized cleanup on route changes, FLP cross-navigation,
   * or any scenario where stale scopes need to be cleared.
   *
   * @since 0.1.0
   */
  resetToGlobalScope(): void {
    this._assertAlive("resetToGlobalScope");
    if (this._scopeStack.length > 1) {
      const depth = this._scopeStack.length - 1;
      this._clearScopeStack();
      Log.debug(`Reset to global scope (popped ${depth} scope(s))`, undefined, LOG_COMPONENT);
    }
  }

  /**
   * Router integration's single scope entry: replace `previous` in place with
   * `scopeId`, so entries pushed above it (open dialogs) stay on top; push
   * when `previous` is no longer on the stack; remove it when `scopeId` is
   * null. Returns the entry now owned by the caller.
   * @internal Called by RegistrationGroup.
   */
  _replaceScope(previous: ScopeHandle | null, scopeId: string | null): ScopeHandle | null {
    this._assertAlive("_replaceScope");
    const index = previous instanceof ScopeEntry && previous.isActive ? this._scopeStack.indexOf(previous) : -1;
    if (scopeId === null) {
      previous?.release();
      return null;
    }
    const normalized = this._resolvePushableScope(scopeId);
    if (index === -1) {
      const entry = this._createScopeEntry(normalized);
      this._scopeStack.push(entry);
      this._dispatcher.interrupt();
      return entry;
    }
    const current = this._scopeStack[index]!;
    if (current.id === normalized) return current;
    current.invalidate();
    const entry = this._createScopeEntry(normalized);
    this._scopeStack[index] = entry;
    this._dispatcher.interrupt();
    Log.debug(`Replaced scope "${current.id}" with "${normalized}"`, undefined, LOG_COMPONENT);
    return entry;
  }

  private _resolvePushableScope(scopeId: string): string {
    const normalized = resolveRequiredScope(scopeId);
    if (normalized === GLOBAL_SCOPE) {
      throw new Error("Cannot push the global scope: it is always at the bottom of the stack");
    }
    return normalized;
  }

  private _createScopeEntry(id: string): ScopeEntry {
    return new ScopeEntry(id, (entry) => this._removeScopeEntry(entry));
  }

  private _removeScopeEntry(entry: ScopeEntry): void {
    if (!entry.isActive) return;
    entry.invalidate();
    this._scopeStack.splice(this._scopeStack.indexOf(entry), 1);
    this._dispatcher.interrupt();
    Log.debug(`Popped scope "${entry.id}" (stack depth: ${this._scopeStack.length})`, undefined, LOG_COMPONENT);
  }

  /** Drop every entry above the global one, marking their handles released. */
  private _clearScopeStack(): void {
    this._dispatcher.interrupt();
    for (const entry of this._scopeStack.splice(1)) {
      entry.invalidate();
    }
  }

  // ──────────────────────────────────────────────
  // Introspection
  // ──────────────────────────────────────────────

  /**
   * Get all active registrations. Returns a new array (safe to iterate).
   * Info objects are flat snapshots - no closures or DOM references leak.
   *
   * @since 0.1.0
   */
  getRegistrations(): ReadonlyArray<HotkeyRegistrationInfo> {
    const hotkeys = Array.from(this._registrations.values()).map((r) => toRegistrationInfo(r));
    if (!this._sequenceManager) return hotkeys;
    return [...hotkeys, ...this._sequenceManager.getRegistrations()];
  }

  /**
   * Get registrations filtered by scope.
   *
   * @since 0.1.0
   */
  getRegistrationsForScope(scopeId: string): ReadonlyArray<HotkeyRegistrationInfo> {
    const normalizedScope = resolveScopeOrGlobal(scopeId);
    const result = this._registrations.inScope(normalizedScope).map((reg) => toRegistrationInfo(reg));

    if (this._sequenceManager) {
      result.push(...this._sequenceManager.getRegistrations(normalizedScope));
    }

    return result;
  }

  /**
   * Find registrations matching a predicate.
   *
   * Useful for checking if a specific hotkey is registered or for building
   * filtered shortcut cheatsheets.
   *
   * @example
   * ```ts
   * // Find all Mod+S registrations
   * const saves = manager.findRegistrations(r => r.normalizedHotkey === "Control+S");
   *
   * // Check if F5 is registered in any scope
   * const hasF5 = manager.findRegistrations(r => r.hotkey === "F5").length > 0;
   * ```
   *
   * @since 0.1.0
   */
  findRegistrations(predicate: (info: HotkeyRegistrationInfo) => boolean): ReadonlyArray<HotkeyRegistrationInfo> {
    return this.getRegistrations().filter(predicate);
  }

  /**
   * Get the detected platform.
   *
   * @since 0.1.0
   */
  getPlatform(): Platform {
    return this._platform;
  }

  private _registerSequence(
    hotkey: string,
    steps: string[],
    callback: HotkeyCallback,
    options?: HotkeyOptions,
  ): HotkeyRegistrationHandle {
    if (options?.overrideNative) throw new Error("overrideNative is supported only for a single chord");
    if (options?.target) {
      Log.warning(
        `Option "target" is ignored for sequence "${hotkey}" - element targeting is not supported for sequences`,
        undefined,
        LOG_COMPONENT,
      );
    }

    this._sequenceManager ??= new SequenceManager(this._platform);
    return this._sequenceManager.registerSequence(hotkey, steps, callback, options);
  }

  // ──────────────────────────────────────────────
  // Unhandled key callback
  // ──────────────────────────────────────────────

  /**
   * Set a callback to be invoked when a key event is not handled.
   *
   * The callback fires for events that *could have been* a hotkey but weren't:
   * no matching registration, matched but disabled, suppressed in inputs, etc.
   * It does NOT fire for IME composition events or pure modifier presses.
   *
   * Pass `null` to remove the callback.
   *
   * @example
   * ```ts
   * manager.setUnhandledHandler((ctx) => {
   *   if (ctx.reason === "no_match") {
   *     MessageToast.show("No action for this key");
   *   }
   * });
   * ```
   *
   * @since 0.1.0
   */
  setUnhandledHandler(callback: UnhandledCallback | null): void {
    this._assertAlive("setUnhandledHandler");
    this._unhandledCallback = callback;
  }

  /**
   * Register an element ID as a generic root node.
   *
   * Generic root nodes are ignored by the focus-tracking logic: when focus
   * bounces to one of these elements (e.g. during rendering transitions),
   * the hotkey manager treats it as if focus did not move.
   *
   * `document`, `window`, `<html>`, `<body>`, and elements with
   * `data-sap-ui-area` are detected automatically. Use this method
   * to register additional custom IDs (e.g. `"content"`).
   *
   * @since 0.1.0
   */
  addGenericRootId(id: string): void {
    this._assertAlive("addGenericRootId");
    this._dispatcher.focusFallback.addGenericRootId(id);
  }

  /**
   * Remove a previously registered generic root ID.
   *
   * @since 0.1.0
   */
  removeGenericRootId(id: string): void {
    this._assertAlive("removeGenericRootId");
    this._dispatcher.focusFallback.removeGenericRootId(id);
  }

  // ──────────────────────────────────────────────
  // Lifecycle
  // ──────────────────────────────────────────────

  /**
   * Destroy the manager: remove all DOM listeners, finalize all groups,
   * clear all registrations, and reset internal state.
   *
   * Call from `Component.exit()` to ensure proper cleanup.
   * After destruction, every method that mutates state throws via `_assertAlive`;
   * the read-only getters keep answering from the cleared state.
   *
   * @since 0.1.0
   */
  override destroy(): void {
    if (this._dispatcher.destroyed) return;
    this._dispatcher.destroy();

    for (const group of this._groups) {
      group._onManagerDestroy();
    }

    if (this._sequenceManager) {
      this._sequenceManager.destroy();
      this._sequenceManager = null;
    }

    this._registrations.clear();
    this._clearScopeStack();
    this._unhandledCallback = null;
    this._isPopoverBlocking = undefined;

    Log.info("HotkeyManager destroyed", undefined, LOG_COMPONENT);

    super.destroy();
  }

  // ──────────────────────────────────────────────
  // Dispatch
  // ──────────────────────────────────────────────

  private _dispatch(event: KeyboardEvent, press: PressSnapshot, override: boolean): boolean {
    const context: MatchContext = {
      event,
      activeScope: this.getActiveScope(),
      isInput: isInputElement(getEventTarget(event)),
      popupOpen: hasOpenPopup(this._isPopoverBlocking, event),
      // Shared by both passes, so a skipped override still explains the key.
      skipInfo: this._unhandledCallback ? (press.skipInfo ??= { reason: UnhandledReason.NoMatch }) : null,
      eligible: (reg) =>
        reg.active &&
        reg.overrideNative === override &&
        reg.revision <= press.revision &&
        this._dispatcher.isCurrent(press),
    };

    const chord = this._dispatchChords(context, press);
    if (override || !this._dispatcher.isCurrent(press)) return chord.consumed;

    // A chord and a sequence can share a key unless the chord changed the dispatch context.
    const sequence = this._sequenceManager?.processKeyEvent(context, press.sequenceRevision) ?? false;
    if (!chord.handled && !sequence && this._dispatcher.isCurrent(press)) this._emitUnhandled(context);
    return chord.consumed || sequence;
  }

  /** `consumed`: a binding owns the key. `handled`: a callback ran, which an ignored repeat does not. */
  private _dispatchChords(context: MatchContext, press: PressSnapshot): { consumed: boolean; handled: boolean } {
    press.path ??= this._dispatcher.focusFallback.resolvePath(context.event);
    const target = this._matcher.matchTargeted(press.path, context);
    let handled = false;
    if (target) {
      const stop = target.options.stopPropagation || (context.event.repeat && target.options.ignoreRepeat);
      handled = this._executeMatch(target, context, press);
      if (stop) return { consumed: true, handled };
    }

    if (!this._dispatcher.isCurrent(press)) return { consumed: target !== null, handled };
    const untargeted = this._matcher.matchUntargeted(context);
    if (untargeted) handled = this._executeMatch(untargeted, context, press) || handled;
    return { consumed: target !== null || untargeted !== null, handled };
  }

  private _emitSuspended(event: KeyboardEvent): void {
    if (!this._unhandledCallback) return;
    this._invokeUnhandled({
      event,
      reason: UnhandledReason.Suspended,
      activeScope: this.getActiveScope(),
      isInput: isInputElement(getEventTarget(event)),
      isPopupOpen: hasOpenPopup(this._isPopoverBlocking, event),
      skippedRegistration: undefined,
    });
  }

  private _emitUnhandled({ event, activeScope, isInput, popupOpen, skipInfo }: MatchContext): void {
    if (!this._unhandledCallback) return;
    this._invokeUnhandled({
      event,
      reason: skipInfo?.reason ?? UnhandledReason.NoMatch,
      activeScope,
      isInput,
      isPopupOpen: popupOpen,
      skippedRegistration: skipInfo?.registration,
    });
  }

  private _invokeUnhandled(context: UnhandledContext): void {
    const callback = this._unhandledCallback;
    if (callback) invokeCallback(() => callback(context), "Unhandled-key callback", LOG_COMPONENT);
  }

  /** Returns whether the callback ran. */
  private _executeMatch(matched: HotkeyRegistration, context: MatchContext, press: PressSnapshot): boolean {
    const { event } = context;
    const opts = matched.options;
    if (opts.preventDefault) event.preventDefault();
    if (opts.stopPropagation) event.stopPropagation();
    if (event.repeat && opts.ignoreRepeat) {
      // The binding that owns the held key explains it, whatever an earlier candidate recorded.
      if (context.skipInfo) {
        context.skipInfo.reason = UnhandledReason.RepeatIgnored;
        context.skipInfo.registration = toRegistrationInfo(matched, true);
      }
      return false;
    }
    invokeCallback(
      () =>
        matched.callback(event, {
          hotkey: matched.hotkey,
          parsedHotkey: { ...matched.parsedHotkey, modifiers: [...matched.parsedHotkey.modifiers] },
          scope: opts.scope,
        }),
      `Hotkey callback for "${matched.normalizedHotkey}"`,
      LOG_COMPONENT,
    );
    // The press that opened or closed a popup must not trigger commands in its new context.
    if (this._dispatcher.isCurrent(press) && context.popupOpen !== hasOpenPopup(this._isPopoverBlocking, event)) {
      this._dispatcher.interrupt();
    }
    return true;
  }

  // ──────────────────────────────────────────────
  // Private: Validation warnings
  // ──────────────────────────────────────────────

  private _logValidationWarnings(normalizedHotkey: string): void {
    const { warnings } = validateHotkey(normalizedHotkey, this._platform);
    for (const warning of warnings) {
      Log.warning(`Hotkey "${normalizedHotkey}": ${warning}`, undefined, LOG_COMPONENT);
    }
  }
}
