import JSONModel from "sap/ui/model/json/JSONModel";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import { Scope } from "../constants";
import BaseController from "./BaseController";

interface UntypedEvent {
  getParameter(name: string): unknown;
}

/**
 * Controller for the tooling-native web component demo page.
 *
 * No manual bridge, no side-effect import. The `kiosk-keyboard-webc`
 * XML namespace is resolved entirely by ui5-tooling-modules at dev/build
 * time, which auto-generates the WebComponent wrapper on the fly.
 *
 * @namespace demo.hotkeys.controller
 */
export default class KioskWebComponentTooling extends BaseController {
  private static readonly _MODEL_NAME = "webc";

  override onInit(): void {
    this.getView()!.setModel(
      new JSONModel({
        lastKey: "None",
        layout: "qwerty",
        registeredTag: "(loading...)",
      }),
      KioskWebComponentTooling._MODEL_NAME,
    );

    this.getRouter().attachRouteMatched(this._onRouteMatched, this);
  }

  /**
   * Show the registered custom-element tag from the rendered DOM in the status
   * panel. Reading the tag needs the element in the document, so it happens here
   * rather than on routeMatched (which fires before the first render).
   */
  override onAfterRendering(): void {
    const domRef = this.byId("toolingKeyboard")?.getDomRef();
    if (domRef) {
      this._getViewModel().setProperty("/registeredTag", `<${domRef.tagName.toLowerCase()}>`);
    }
  }

  override onExit(): void {
    this.getRouter().detachRouteMatched(this._onRouteMatched, this);
  }

  onNavBack(): void {
    this._setKeyboardRouteActive(false);
    this.getRouter().navTo(Scope.KioskHub);
  }

  onKeyPress(event: UntypedEvent): void {
    const rawKey = event.getParameter("key");
    const key = typeof rawKey === "string" ? rawKey : "";
    const shift = event.getParameter("shiftKey") === true;
    this._getViewModel().setProperty("/lastKey", shift ? `${key} (Shift)` : key);
  }

  onLayoutChange(event: UntypedEvent): void {
    const rawLayout = event.getParameter("effectiveLayout");
    const layout = typeof rawLayout === "string" ? rawLayout : "";
    this._getViewModel().setProperty("/layout", layout);
  }

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    const routeName = event.getParameter("name");
    this._setKeyboardRouteActive(routeName === Scope.KioskWebComponentTooling);
  }

  private _setKeyboardRouteActive(active: boolean): void {
    const control = this.byId("toolingKeyboard");
    if (!control) return;

    if (active) {
      control.setProperty("autoShow", true);
      return;
    }

    if ("close" in control) {
      // SAFETY: the `in` check is the runtime guard. ui5-tooling-modules mirrors the custom
      // element's public API onto the generated wrapper, so a `close` member on that wrapper is
      // the element's no-argument close() method.
      (control.close as () => void)();
    }
    control.setProperty("autoShow", false);

    const viewModel = this._getViewModel();
    viewModel.setProperty("/lastKey", "None");
    viewModel.setProperty("/layout", "qwerty");
  }

  private _getViewModel(): JSONModel {
    // SAFETY: onInit sets a JSONModel on this view under _MODEL_NAME, and nothing else
    // registers anything under that key.
    return this.getView()!.getModel(KioskWebComponentTooling._MODEL_NAME) as JSONModel;
  }
}
