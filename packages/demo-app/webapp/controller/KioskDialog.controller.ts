import type Dialog from "sap/m/Dialog";
import type Input from "sap/m/Input";
import type { Button$PressEvent } from "sap/m/Button";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import type KioskKeyboard from "ui5/kiosk/KioskKeyboard";
import type { KioskKeyboard$KeyPressEvent } from "ui5/kiosk/KioskKeyboard";
import { Scope } from "../constants";
import BaseController from "./BaseController";

/**
 * Keyboard behavior with sap.m.Dialog - two approaches:
 * A) Dialog without keyboard (docked auto-closes), and
 * B) Dialog with embedded inline keyboard.
 *
 * Both dialogs are XML fragments loaded once and reused across opens; cleanup
 * and re-focus hang off the dialog's afterClose so ESC and router-driven closes
 * behave identically.
 *
 * @namespace demo.hotkeys.controller
 */
export default class KioskDialog extends BaseController {
  private _dialogA?: Promise<Dialog>;
  private _dialogB?: Promise<Dialog>;
  private _routeActive = false;

  override onInit(): void {
    const stateModel = this.getStateModel();
    stateModel.setProperty("/dialogDockedOpen", false);
    stateModel.setProperty("/dialogLastKey", "None");
    this.getRouter().attachRouteMatched(this._onRouteMatched, this);
  }

  override onExit(): void {
    this.getRouter().detachRouteMatched(this._onRouteMatched, this);
    this._setKeyboardRouteActive(false);
  }

  onKeyPress(event: KioskKeyboard$KeyPressEvent): void {
    this.getStateModel().setProperty("/dialogLastKey", this.formatKeyPress(event));
  }

  onDockedAfterOpen(): void {
    this.getStateModel().setProperty("/dialogDockedOpen", true);
  }

  onDockedAfterClose(): void {
    this.getStateModel().setProperty("/dialogDockedOpen", false);
  }

  onOpenDialogA(): void {
    // SAFETY: loadFragment resolves to the fragment's single root control, and
    // DialogNoKeyboard.fragment.xml declares exactly one, a sap.m.Dialog.
    const load = (this._dialogA ??= this.loadFragment({
      name: "demo.hotkeys.view.fragments.DialogNoKeyboard",
    }) as Promise<Dialog>);
    void load
      .then((dialog) => {
        if (this._routeActive && !this.getView()?.isDestroyed()) {
          dialog.open();
        }
      })
      .catch(() => {
        if (this._dialogA === load) this._dialogA = undefined;
      });
  }

  onOpenDialogB(): void {
    // SAFETY: loadFragment resolves to the fragment's single root control, and
    // DialogEmbeddedKeyboard.fragment.xml declares exactly one, a sap.m.Dialog.
    const load = (this._dialogB ??= this.loadFragment({
      name: "demo.hotkeys.view.fragments.DialogEmbeddedKeyboard",
    }) as Promise<Dialog>);
    void load
      .then((dialog) => {
        if (this._routeActive && !this.getView()?.isDestroyed()) {
          dialog.open();
        }
      })
      .catch(() => {
        if (this._dialogB === load) this._dialogB = undefined;
      });
  }

  onCloseDialog(event: Button$PressEvent): void {
    // SAFETY: both fragments wire this handler to a Button sitting in the Dialog's beginButton
    // aggregation, so the pressed button's parent is that Dialog.
    (event.getSource().getParent() as Dialog).close();
  }

  onDialogBBeforeOpen(): void {
    // The dialog is reused across opens, so clear any latch state (armed
    // Shift, etc.) the embedded keyboard carried from the previous session.
    // SAFETY: DialogEmbeddedKeyboard.fragment.xml declares dialogBKeyboard as a
    // ui5.kiosk.KioskKeyboard, and beforeOpen only fires once that fragment is loaded.
    (this.byId("dialogBKeyboard") as KioskKeyboard).reset();
  }

  onDialogAfterClose(): void {
    if (!this._routeActive) return;
    // Re-focus page input so the docked keyboard resumes.
    // SAFETY: KioskDialog.view.xml declares pageInput as a sap.m.Input; the undefined arm covers
    // an afterClose that arrives once the view is gone.
    (this.byId("pageInput") as Input | undefined)?.focus();
  }

  onNavBack(): void {
    this._setKeyboardRouteActive(false);
    // Router navigation closes any open dialog automatically (closeOnNavigation).
    this.getRouter().navTo(Scope.KioskHub);
  }

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    this._setKeyboardRouteActive(event.getParameter("name") === Scope.KioskDialog);
  }

  private _setKeyboardRouteActive(active: boolean): void {
    this._routeActive = active;
    // SAFETY: KioskDialog.view.xml declares dialogDockedKeyboard as a ui5.kiosk.KioskKeyboard.
    const keyboard = this.byId("dialogDockedKeyboard") as KioskKeyboard | undefined;
    if (!keyboard) return;

    if (active) {
      keyboard.setAutoShow(true);
      return;
    }

    keyboard.close();
    keyboard.setAutoShow(false);
  }
}
