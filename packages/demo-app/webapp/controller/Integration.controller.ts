import JSONModel from "sap/ui/model/json/JSONModel";
import type Input from "sap/m/Input";
import { Scope } from "../constants";
import BaseController from "./BaseController";
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";
import type { KioskKeyboard$KeyPressEvent } from "ui5/kiosk/KioskKeyboard";

/**
 * Combined integration demo for ui5.hotkeys and ui5.kiosk.
 *
 * @namespace demo.hotkeys.controller
 */
export default class Integration extends BaseController {
  private static readonly COMBO_HOTKEY = "Ctrl+Shift+M";

  private _hotkeys!: RegistrationGroup;
  private _viewModel!: JSONModel;

  override onInit(): void {
    this._viewModel = new JSONModel({ lastKioskKey: "None", savedDraft: "Nothing saved yet" });
    this.getView()!.setModel(this._viewModel, "integration");

    this._hotkeys = this.getTypedComponent().getHotkeyManager().createGroup();

    const stateModel = this.getStateModel();
    stateModel.setProperty("/comboStatus", `Try ${Integration.COMBO_HOTKEY} or type with the virtual keyboard.`);
    stateModel.setProperty("/comboText", "");

    this._hotkeys.register("Mod+S", () => this.onSave(), {
      scope: Scope.Integration,
      description: "Save draft",
    });

    this._hotkeys.register(
      Integration.COMBO_HOTKEY,
      () => {
        const previous: string = stateModel.getProperty("/comboText") || "";
        const next = `${previous}${previous ? " " : ""}[hotkey:${Integration.COMBO_HOTKEY}]`;
        stateModel.setProperty("/comboText", next);
        stateModel.setProperty("/comboStatus", `${Integration.COMBO_HOTKEY} fired via HotkeyManager.`);
        stateModel.setProperty("/lastAction", "Integration hotkey fired");
        this.getTypedComponent().showFeedback(`${Integration.COMBO_HOTKEY}: Integration hotkey fired`);
      },
      {
        scope: Scope.Integration,
        description: "Integration hotkey",
      },
    );
  }

  onNavBack(): void {
    this.getRouter().navTo(Scope.Main);
  }

  onValidateDraft(): void {
    this._validateDraft();
  }

  /** Keyboard and button use the same validation, including while the input has focus. */
  onSave(): void {
    const draft = this._validateDraft();
    if (draft === null) return;
    this._viewModel.setProperty("/savedDraft", draft);
    this.getStateModel().setProperty("/lastAction", "Draft saved");
  }

  private _validateDraft(): string | null {
    // valueLiveUpdate keeps this simple string binding current before a change event.
    const draft: string = this.getStateModel().getProperty("/comboText");
    const valid = draft.trim().length > 0;
    // SAFETY: Integration.view.xml declares comboInput as sap.m.Input.
    const input = this.byId("comboInput") as Input;
    input.setValueState(valid ? "None" : "Error");
    return valid ? draft : null;
  }

  onKioskKeyPress(event: KioskKeyboard$KeyPressEvent): void {
    this._viewModel.setProperty("/lastKioskKey", this.formatKeyPress(event) || "None");
    this.getStateModel().setProperty("/lastAction", "Kiosk keyPress event");
  }

  override onExit(): void {
    this._hotkeys.destroyAll();
    this._viewModel.destroy();
  }
}
