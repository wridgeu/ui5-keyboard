/// <reference types="@sapui5/types/types/sap.ushell" />

import Log from "sap/base/Log";
import Component from "sap/ui/core/Component";
import UI5Element from "sap/ui/core/Element";
import type UIComponent from "sap/ui/core/UIComponent";
import type Container from "sap/ushell/Container";
import type AppLifeCycle from "sap/ushell/services/AppLifeCycle";
import type { HotkeyManagerOptions } from "../types";
import { observeRejection } from "./callbacks";
import { getEventTarget } from "./dom";

const LOG_COMPONENT = "ui5.hotkeys.EventOwnership";

// closestTo stops at a shadow root. Continue from its host.
function closestControl(target: Element): UI5Element | undefined {
  for (let element: Element | null = target; element;) {
    const html = element instanceof HTMLElement ? element : element.parentElement;
    const control = html ? UI5Element.closestTo(html) : undefined;
    if (control) return control;
    const root = element.getRootNode();
    element = root instanceof ShadowRoot ? root.host : null;
  }
  return undefined;
}

// A dialog in the static area is outside the root's DOM. Check its UI5 owner
// or the owner of the view it was added to as a dependent.
function ownsControl(component: UIComponent, target: Element): boolean {
  for (let control = closestControl(target); control;) {
    const owner = Component.getOwnerComponentFor(control);
    if (owner) return owner === component;
    const parent = control.getParent();
    control = parent instanceof UI5Element ? parent : undefined;
  }
  return false;
}

/** One host boundary per manager. No shell dependency in standalone applications. */
export default class EventOwnership {
  readonly inLaunchpad: boolean;
  readonly trackInteractions: boolean;
  private _lastInteraction?: "app" | "shell";
  private _lifeCycle?: AppLifeCycle;
  private _owns?: (event: Event) => boolean;

  constructor({ component, ownsEvent }: HotkeyManagerOptions) {
    // SAFETY: the single-name lookup only returns an already loaded module.
    const container = sap.ui.require("sap/ushell/Container") as typeof Container | undefined;
    this.inLaunchpad = !!container;
    this.trackInteractions = this.inLaunchpad && !!component && !ownsEvent;
    if (ownsEvent) {
      this._owns = ownsEvent;
    } else if (component) {
      this._owns = (event) => this._belongsTo(component, event);
      if (container) void this._connect(container);
    } else if (this.inLaunchpad) {
      // AppLifeCycle.getCurrentApplication() can still describe the previous
      // app during Component.init. Never guess which component created us.
      Log.warning(
        "Shortcuts inactive in FLP. Supply component or ownsEvent to HotkeyManager.",
        undefined,
        LOG_COMPONENT,
      );
    } else {
      this._owns = () => true;
    }
  }

  destroy(): void {
    this._owns = undefined;
    this._lifeCycle = undefined;
  }

  reset(): void {
    this._lastInteraction = undefined;
  }

  owns(event: Event): boolean {
    try {
      const result = this._owns?.(event);
      if (typeof result !== "boolean") observeRejection(result, "ownsEvent", LOG_COMPONENT);
      const owned = result === true;
      if (this.trackInteractions && (event.type === "focusin" || event.type === "pointerdown")) {
        this._lastInteraction = owned ? "app" : "shell";
      } else if (!owned && event.type === "keydown" && this._lastInteraction === "app") {
        this.reset();
      }
      return owned;
    } catch (error) {
      this.reset();
      Log.warning("Cannot establish keyboard event ownership", String(error), LOG_COMPONENT);
      return false;
    }
  }

  private async _connect(container: typeof Container): Promise<void> {
    try {
      const service = await container.getServiceAsync<AppLifeCycle>("AppLifeCycle");
      if (this._owns) this._lifeCycle = service;
    } catch (error) {
      Log.debug("No FLP foreground service. Unfocused keys require an app interaction.", String(error), LOG_COMPONENT);
    }
  }

  /** Resolve the root on every event. Both the control and its DOM may be replaced by UI5. */
  private _belongsTo(component: UIComponent, event: Event): boolean {
    if (component.isDestroyed()) return false;
    const root = component.getRootControl()?.getDomRef();
    const origin = getEventTarget(event);
    const target = origin === window || origin === document ? document.activeElement : origin;
    if (!(target instanceof Element)) return false;
    if (target === document.body || target === document.documentElement) {
      if (event.type !== "keydown" || !root?.isConnected) return false;
      return !this.inLaunchpad || this._isForeground(component, root);
    }
    if (root && (event.composedPath().includes(root) || root.contains(target))) return true;
    return ownsControl(component, target);
  }

  /** A tile launch or rerender can leave focus on body. Check the live foreground
   * app here, never the app that was current during Component.init(). */
  private _isForeground(component: UIComponent, root: Element): boolean {
    if (this._lastInteraction === "shell" || !root.getClientRects().length) return false;
    const current = this._lifeCycle?.getCurrentApplication();
    if (!current) return this._lastInteraction === "app";
    return !current.homePage && current.componentInstance === component;
  }
}
