import JSONModel from "sap/ui/model/json/JSONModel";
import KioskKeyboard from "ui5/kiosk/KioskKeyboard";
import type {
  KioskKeyboard$KeyPressEvent,
  KioskKeyboard$KeyboardTypeChangeEvent,
  KioskKeyboard$LayoutChangeEvent,
} from "ui5/kiosk/KioskKeyboard";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import { Scope } from "../constants";
import BaseController from "./BaseController";

interface LogEntry {
  time: Date;
  event: string;
  detail: string;
  state: string;
}

/** The part of a focus event UI5 hands to an `onfocusin` / `onfocusout` event delegate. */
interface FocusDelegateEvent {
  target: EventTarget | null;
  relatedTarget: EventTarget | null;
}

/**
 * Focus scenarios demo - interactive testbed for verifying docked KioskKeyboard
 * focus transitions, auto-show/close behavior, and deferred focus handling.
 *
 * @namespace demo.hotkeys.controller
 */
export default class KioskFocusScenarios extends BaseController {
  private static readonly _MAX_LOG = 80;

  private _logModel!: JSONModel;
  private _focusDelegate!: {
    onfocusin: (event: FocusDelegateEvent) => void;
    onfocusout: (event: FocusDelegateEvent) => void;
  };
  private _deferredTimer: ReturnType<typeof setTimeout> | null = null;

  override onInit(): void {
    this._logModel = new JSONModel({ entries: [] });
    this.getView()!.setModel(this._logModel, "log");

    this._focusDelegate = {
      onfocusin: this._onDomFocusIn.bind(this),
      onfocusout: this._onDomFocusOut.bind(this),
    };
    this.byId("scenarioArea")!.addEventDelegate(this._focusDelegate);

    this.getRouter().attachRouteMatched(this._onRouteMatched, this);
  }

  override onExit(): void {
    this.getRouter().detachRouteMatched(this._onRouteMatched, this);
    this.byId("scenarioArea")?.removeEventDelegate(this._focusDelegate);
    this._setKeyboardRouteActive(false);

    if (this._deferredTimer !== null) {
      clearTimeout(this._deferredTimer);
      this._deferredTimer = null;
    }
  }

  // Keyboard events

  onKeyPress(event: KioskKeyboard$KeyPressEvent): void {
    this._addLogEntry("keyPress", this.formatKeyPress(event), "Information");
  }

  onAfterOpen(): void {
    this._addLogEntry("afterOpen", "Keyboard opened", "Success");
  }

  onAfterClose(): void {
    this._addLogEntry("afterClose", "Keyboard closed", "None");
  }

  onKeyboardTypeChange(event: KioskKeyboard$KeyboardTypeChangeEvent): void {
    const type = event.getParameter("keyboardType") ?? "";
    const prev = event.getParameter("previousKeyboardType") ?? "";
    const auto = event.getParameter("autoDetected") ?? false;
    this._addLogEntry("typeChange", auto ? `${prev} \u2192 ${type} (auto)` : `${prev} \u2192 ${type}`, "Information");
  }

  onLayoutChange(event: KioskKeyboard$LayoutChangeEvent): void {
    const effective = event.getParameter("effectiveLayout") ?? "";
    this._addLogEntry("layoutChange", `${effective} (${event.getParameter("reason") ?? ""})`, "Information");
  }

  // Scenario handlers

  onAdjacentButtonPress(): void {
    this._addLogEntry("press", "Adjacent Button pressed", "Information");
  }

  onDeferredFocus(): void {
    if (this._deferredTimer !== null) {
      clearTimeout(this._deferredTimer);
    }

    const input1 = this.byId("focusInput1")!;
    input1.focus();
    this._addLogEntry("timer", "Focus \u2192 focusInput1; moving to outsideInput in 2 s", "Warning");

    this._deferredTimer = setTimeout(() => {
      this._deferredTimer = null;
      const outside = this.byId("outsideInput")!;
      outside.focus();
      this._addLogEntry("timer", "Deferred focus \u2192 outsideInput (relatedTarget was null)", "Warning");
    }, 2000);
  }

  onClearLog(): void {
    this._logModel.setProperty("/entries", []);
  }

  formatLogTime(value: Date | string | null): string {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const pad = (n: number, size: number): string => String(n).padStart(size, "0");
    return `${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(date.getSeconds(), 2)}.${pad(date.getMilliseconds(), 3)}`;
  }

  onNavBack(): void {
    this._setKeyboardRouteActive(false);
    this.getRouter().navTo(Scope.KioskHub);
  }

  // DOM focus delegate

  private _onDomFocusIn(event: FocusDelegateEvent): void {
    const target = this._describeElement(event.target);
    const related = this._describeElement(event.relatedTarget);
    this._addLogEntry("focusin", `${target} \u2190 from ${related}`, "Success");
  }

  private _onDomFocusOut(event: FocusDelegateEvent): void {
    const target = this._describeElement(event.target);
    const related = this._describeElement(event.relatedTarget);
    this._addLogEntry("focusout", `${target} \u2192 to ${related}`, "Warning");
  }

  // Private helpers

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    this._setKeyboardRouteActive(event.getParameter("name") === Scope.KioskFocusScenarios);
  }

  private _setKeyboardRouteActive(active: boolean): void {
    // SAFETY: the view declares `<kiosk:KioskKeyboard id="focusKeyboard">`; the route handler
    // can also run once the view is being destroyed, which the `undefined` covers.
    const keyboard = this.byId("focusKeyboard") as KioskKeyboard | undefined;
    if (!keyboard) return;

    if (active) {
      keyboard.setAutoShow(true);
      return;
    }

    if (this._deferredTimer !== null) {
      clearTimeout(this._deferredTimer);
      this._deferredTimer = null;
    }
    keyboard.close();
    keyboard.setAutoShow(false);
  }

  private _describeElement(el: EventTarget | null): string {
    if (!(el instanceof HTMLElement)) return "(null)";
    const id = el.id;
    if (!id) return el.tagName.toLowerCase();
    const prefix = this.getView()!.getId() + "--";
    return id.startsWith(prefix) ? id.slice(prefix.length) : id;
  }

  private _addLogEntry(event: string, detail: string, state: string): void {
    const current: LogEntry[] = this._logModel.getProperty("/entries");
    const next = [{ time: new Date(), event, detail, state }, ...current].slice(0, KioskFocusScenarios._MAX_LOG);
    this._logModel.setProperty("/entries", next);
  }
}
