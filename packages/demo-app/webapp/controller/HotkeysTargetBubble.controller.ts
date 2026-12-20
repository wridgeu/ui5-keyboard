import NavContainer from "sap/m/NavContainer";
import DateFormat from "sap/ui/core/format/DateFormat";
import { ValueState } from "sap/ui/core/library";
import type Router from "sap/ui/core/routing/Router";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";
import { Scope } from "../constants";
import BaseController from "./BaseController";

interface LogEntry {
  time: string;
  event: string;
  detail: string;
  state: ValueState;
}

/**
 * @namespace demo.hotkeys.controller
 */
export default class HotkeysTargetBubble extends BaseController {
  private static readonly _MAX_LOG = 80;
  private readonly _time = DateFormat.getTimeInstance({ pattern: "HH:mm:ss.SSS" });
  private readonly _logModel = new TypedJSONModel<{ entries: LogEntry[] }>({ entries: [] });
  private _hotkeys!: RegistrationGroup;
  /** Kept from onInit: the component may already have dropped its router when the view is destroyed. */
  private _router!: Router;

  override onInit(): void {
    this.getView()!.setModel(this._logModel, "bubbleLog");
    this._router = this.getRouter();
    this._router.attachRouteMatched(this._onRouteMatched, this);
    this._router.attachBypassed(this._onBypassed, this);

    const scope = Scope.HotkeysTargetBubble;
    this._hotkeys = this.getTypedComponent().getHotkeyManager().createGroup();
    this._hotkeys.register("Escape", () => this._log("outer target fired", ValueState.Warning), {
      scope,
      target: () => this.byId("outerTargetBox")?.getDomRef() ?? null,
      description: "Outer target Escape",
    });
    this._hotkeys.register(
      "Escape",
      () => {
        this._log("inner target fired", ValueState.Success);
        this.getStateModel().setProperty("/lastAction", "Target bubble demo fired");
      },
      {
        scope,
        target: () => this.byId("bubbleInput")?.getDomRef() ?? null,
        description: "Inner target Escape",
      },
    );
    this._hotkeys.register("Escape", () => this._log("outside nested target", ValueState.Information), {
      scope,
      stopPropagation: false,
      description: "Route fallback Escape",
    });
  }

  override onExit(): void {
    this._router.detachRouteMatched(this._onRouteMatched, this);
    this._router.detachBypassed(this._onBypassed, this);
    this._setAutoFocus(true);
    this._hotkeys.destroyAll();
    this._logModel.destroy();
  }

  onClearLog(): void {
    this._logModel.setProperty("/entries", []);
  }

  onNavBack(): void {
    this.getRouter().navTo(Scope.HotkeysHub);
  }

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    this._setAutoFocus(event.getParameter("name") !== Scope.HotkeysTargetBubble);
  }

  private _onBypassed(): void {
    this._setAutoFocus(true);
  }

  private _setAutoFocus(enabled: boolean): void {
    const parent = this.getView()?.getParent();
    if (parent instanceof NavContainer) parent.setAutoFocus(enabled);
  }

  private _log(detail: string, state: ValueState): void {
    const entry = { time: this._time.format(new Date()), event: "Escape", detail, state };
    const entries = [entry, ...this._logModel.getData().entries].slice(0, HotkeysTargetBubble._MAX_LOG);
    this._logModel.setProperty("/entries", entries);
  }
}
