import Log from "sap/base/Log";
import { trackRegistration } from "./internal/registration-handle";
import type Router from "sap/ui/core/routing/Router";
import type { Router$BeforeRouteMatchedEvent } from "sap/ui/core/routing/Router";
import type {
  Hotkey,
  HotkeyCallback,
  HotkeyOptions,
  HotkeyRegistrationInfo,
  HotkeyRegistrationHandle,
  ScopeHandle,
} from "./types";

/** The manager operations a group drives. `HotkeyManager` satisfies it. */
interface RegistrationGroupManager {
  register(hotkey: Hotkey, callback: HotkeyCallback, options?: HotkeyOptions): HotkeyRegistrationHandle;
  getRegistrations(): ReadonlyArray<HotkeyRegistrationInfo>;
  _replaceScope(previous: ScopeHandle | null, scopeId: string | null): ScopeHandle | null;
}

/**
 * Groups hotkey and sequence registrations for collective lifecycle management.
 *
 * Created via `HotkeyManager.createGroup()`. Tracks all registrations made
 * through it, enabling single-call cleanup via `destroyAll()`.
 *
 * Lifecycle behavior:
 * - Calling `destroyAll()` finalizes the group (idempotent).
 * - `HotkeyManager.destroy()` also finalizes all groups created from that manager.
 *   This prevents stale group/handle reuse across Component recreation.
 *
 * Recommended for controller code where registrations should be cleaned up
 * in `onExit()`:
 *
 * @example
 * ```ts
 * private _hotkeys = this._manager.createGroup();
 *
 * onInit(): void {
 *   this._hotkeys.register("F5", handler, { scope: "main" });
 *   this._hotkeys.register("g i", handler, { scope: "main" });
 * }
 *
 * onExit(): void {
 *   this._hotkeys.destroyAll();
 * }
 * ```
 *
 * @since 0.1.0
 */
export default class RegistrationGroup {
  private _manager: RegistrationGroupManager | null;
  private _handles: Set<HotkeyRegistrationHandle> = new Set();
  private _onDispose: (() => void) | null;
  private _routerCleanup: (() => void) | null = null;
  private _routeScope: ScopeHandle | null = null;

  constructor(manager: RegistrationGroupManager, onDispose?: () => void) {
    this._manager = manager;
    this._onDispose = onDispose ?? null;
  }

  /**
   * Register a hotkey and track its handle in this group.
   *
   * The manager removes the handle from this group on unregister or replacement.
   *
   * @param hotkey - Hotkey string (e.g. "Mod+S", "Escape").
   * @param callback - Callback invoked when the hotkey matches.
   * @param options - Optional registration options.
   * @returns A lifecycle handle for the new registration.
   * @throws Error if this group has already been destroyed.
   * @since 0.1.0
   */
  register(hotkey: Hotkey, callback: HotkeyCallback, options?: HotkeyOptions): HotkeyRegistrationHandle {
    if (!this._manager) throw new Error("Cannot register on a destroyed RegistrationGroup");
    const handle = this._manager.register(hotkey, callback, options);
    trackRegistration(this._handles, handle);
    return handle;
  }

  /**
   * Enable automatic scope management via a UI5 Router.
   *
   * Attaches a `beforeRouteMatched` listener that keeps one scope stack entry
   * named after the matched route, plus a `bypassed` listener that removes it
   * so an unmatched hash does not inherit the previous route's scope. A route
   * change replaces that entry in place: scopes pushed above it, such as an
   * open dialog's, stay on top until their owner releases them. Both listeners
   * are automatically detached when `destroyAll()` is called.
   *
   * Calling this again silently replaces the previous router. Once replaced, or once
   * the group is destroyed, the previous attachment's listeners ignore any event
   * already in flight, even when the same router is attached again.
   *
   * @param router - A UI5 Router or any object with `attachBeforeRouteMatched` / `detachBeforeRouteMatched` and `attachBypassed` / `detachBypassed`.
   * @since 0.1.0
   */
  enableRouterIntegration(router: Router): void {
    if (!this._manager) throw new Error("Cannot enableRouterIntegration on a destroyed RegistrationGroup");

    this._routerCleanup?.();
    this._routerCleanup = null;

    // UI5 snapshots its listener list, so an earlier listener can detach us mid-event.
    const handler = (event: Router$BeforeRouteMatchedEvent) => {
      if (this._routerCleanup !== cleanup || !this._manager) return;
      const routeName = event.getParameter("name");
      const trimmed = typeof routeName === "string" ? routeName.trim() : "";
      this._routeScope = this._manager._replaceScope(this._routeScope, trimmed || null);
    };

    const bypassedHandler = () => {
      if (this._routerCleanup !== cleanup || !this._manager) return;
      this._routeScope = this._manager._replaceScope(this._routeScope, null);
    };

    const cleanup = () => {
      router.detachBeforeRouteMatched(handler, this);
      router.detachBypassed(bypassedHandler, this);
    };
    router.attachBeforeRouteMatched(handler, this);
    router.attachBypassed(bypassedHandler, this);
    this._routerCleanup = cleanup;

    Log.info("Router integration enabled (via group)", undefined, "ui5.hotkeys.RegistrationGroup");
  }

  /**
   * Unregister all tracked handles and detach router integration. Safe to call multiple times.
   *
   * @since 0.1.0
   */
  destroyAll(): void {
    this._finalize(false);
  }

  /** @internal The manager clears the entire scope stack and both registration stores. */
  _onManagerDestroy(): void {
    this._finalize(true);
  }

  private _finalize(managerDestroyed: boolean): void {
    if (!this._manager) return;
    this._manager = null;
    this._routerCleanup?.();
    this._routerCleanup = null;
    if (!managerDestroyed) {
      this._routeScope?.release();
      for (const handle of this._handles) handle.unregister();
    }
    this._routeScope = null;
    this._handles.clear();
    this._onDispose?.();
    this._onDispose = null;
  }

  /**
   * Whether destroyAll() has been called.
   *
   * @since 0.1.0
   */
  get isDestroyed(): boolean {
    return this._manager === null;
  }

  /**
   * Number of active registrations (hotkeys + sequences) in this group.
   *
   * @since 0.1.0
   */
  get size(): number {
    this._pruneInactive();
    return this._handles.size;
  }

  /**
   * Get the group's currently active registrations (hotkeys and sequences).
   *
   * @since 0.1.0
   */
  getRegistrations(): ReadonlyArray<HotkeyRegistrationInfo> {
    this._pruneInactive();
    if (!this._manager || !this._handles.size) return [];
    const ids = new Set<string>();
    for (const handle of this._handles) {
      ids.add(handle.id);
    }
    return this._manager.getRegistrations().filter((info) => ids.has(info.id));
  }

  /** Also support groups constructed with a custom manager that returns plain handles. */
  private _pruneInactive(): void {
    for (const handle of this._handles) {
      if (!handle.isActive) this._handles.delete(handle);
    }
  }
}
