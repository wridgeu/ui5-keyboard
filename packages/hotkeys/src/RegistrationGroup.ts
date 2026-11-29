import Log from "sap/base/Log";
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
  private _manager: RegistrationGroupManager;
  private _handles: Set<HotkeyRegistrationHandle> = new Set();
  private _destroyed = false;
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
   * The returned handle is the manager's handle. Handles whose registrations
   * are unregistered individually are pruned lazily from the group's tracking.
   *
   * @param hotkey - Hotkey string (e.g. "Mod+S", "Escape").
   * @param callback - Callback invoked when the hotkey matches.
   * @param options - Optional registration options.
   * @returns A lifecycle handle for the new registration.
   * @throws Error if this group has already been destroyed.
   * @since 0.1.0
   */
  register(hotkey: Hotkey, callback: HotkeyCallback, options?: HotkeyOptions): HotkeyRegistrationHandle {
    if (this._destroyed) throw new Error("Cannot register on a destroyed RegistrationGroup");
    const handle = this._manager.register(hotkey, callback, options);
    this._handles.add(handle);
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
   * Calling this again silently replaces the previous router.
   *
   * @param router - A UI5 Router or any object with `attachBeforeRouteMatched` / `detachBeforeRouteMatched` and `attachBypassed` / `detachBypassed`.
   * @since 0.1.0
   */
  enableRouterIntegration(router: Router): void {
    if (this._destroyed) throw new Error("Cannot enableRouterIntegration on a destroyed RegistrationGroup");

    if (this._routerCleanup) {
      this._routerCleanup();
      this._routerCleanup = null;
    }

    const handler = (event: Router$BeforeRouteMatchedEvent) => {
      const routeName = event.getParameter("name");
      const trimmed = typeof routeName === "string" ? routeName.trim() : "";
      this._routeScope = this._manager._replaceScope(this._routeScope, trimmed || null);
    };

    const bypassedHandler = () => {
      this._routeScope = this._manager._replaceScope(this._routeScope, null);
    };

    router.attachBeforeRouteMatched(handler, this);
    router.attachBypassed(bypassedHandler, this);
    this._routerCleanup = () => {
      router.detachBeforeRouteMatched(handler, this);
      router.detachBypassed(bypassedHandler, this);
    };

    Log.info("Router integration enabled (via group)", undefined, "ui5.hotkeys.RegistrationGroup");
  }

  /**
   * Unregister all tracked handles and detach router integration. Safe to call multiple times.
   *
   * @since 0.1.0
   */
  destroyAll(): void {
    if (this._destroyed) return;

    if (this._routerCleanup) {
      this._routerCleanup();
      this._routerCleanup = null;
    }

    this._routeScope?.release();
    this._routeScope = null;

    for (const h of this._handles) {
      h.unregister();
    }
    this._handles.clear();
    this._destroyed = true;
    this._dispose();
  }

  /** @internal Called by HotkeyManager.destroy() to finalize lifecycle-bound groups. */
  _onManagerDestroy(): void {
    if (this._destroyed) return;

    if (this._routerCleanup) {
      this._routerCleanup();
      this._routerCleanup = null;
    }

    this._routeScope = null;
    this._handles.clear();
    this._destroyed = true;
    this._dispose();
  }

  /**
   * Whether destroyAll() has been called.
   *
   * @since 0.1.0
   */
  get isDestroyed(): boolean {
    return this._destroyed;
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
    if (this._handles.size === 0) return [];
    const ids = new Set<string>();
    for (const handle of this._handles) {
      ids.add(handle.id);
    }
    return this._manager.getRegistrations().filter((info) => ids.has(info.id));
  }

  /** Drop handles whose registrations were unregistered individually. */
  private _pruneInactive(): void {
    for (const handle of this._handles) {
      if (!handle.isActive) this._handles.delete(handle);
    }
  }

  private _dispose(): void {
    this._onDispose?.();
    this._onDispose = null;
  }
}
