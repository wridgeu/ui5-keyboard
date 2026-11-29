import MessageToast from "sap/m/MessageToast";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import { Scope } from "../constants";
import BaseController from "./BaseController";
import type HotkeyManager from "ui5/hotkeys/HotkeyManager";
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";
import type HotkeyRecorder from "ui5/hotkeys/HotkeyRecorder";
import type { HotkeyRegistrationHandle } from "ui5/hotkeys/types";
import { ConflictBehavior } from "ui5/hotkeys/library";

/**
 * Detail view controller - demonstrates route-scoped hotkeys and HotkeyRecorder.
 *
 * No scope management code needed - `enableRouterIntegration()` in
 * the Component handles it.
 *
 * @namespace demo.hotkeys.controller
 */
export default class Detail extends BaseController {
  private _manager!: HotkeyManager;
  private _hotkeys!: RegistrationGroup;
  private _recorder: HotkeyRecorder | null = null;
  private _dynamicHandle: HotkeyRegistrationHandle | null = null;

  override onInit(): void {
    this._manager = this.getTypedComponent().getHotkeyManager();
    this._hotkeys = this._manager.createGroup();
    const stateModel = this.getStateModel();
    this.getRouter().attachRouteMatched(this._onRouteMatched, this);

    // Scope "detail" matches the route name - auto-activated by router integration
    this._hotkeys.register(
      "F5",
      () => {
        stateModel.setProperty("/lastAction", "Refresh (Detail View)");
        MessageToast.show("F5: Refresh from Detail View");
      },
      {
        scope: Scope.Detail,
        description: "Refresh (Detail View)",
      },
    );

    this._hotkeys.register(
      "Mod+B",
      () => {
        this._navBack();
      },
      {
        scope: Scope.Detail,
        description: "Navigate Back",
      },
    );
  }

  onNavBack(): void {
    this._navBack();
  }

  onStartRecording(): void {
    if (this._recorder?.isRecording) return;
    this._destroyRecorder();

    const stateModel = this.getStateModel();
    stateModel.setProperty("/isRecording", true);

    this._recorder = this._manager.createRecorder({
      onRecord: (hotkey) => {
        stateModel.setProperty("/recordedShortcut", hotkey || "(cleared)");
        stateModel.setProperty("/isRecording", false);

        this._unregisterDynamic();

        if (hotkey) {
          this._dynamicHandle = this._hotkeys.register(
            hotkey,
            () => {
              stateModel.setProperty("/lastAction", `Custom shortcut: ${hotkey}`);
              MessageToast.show(`Custom shortcut fired: ${hotkey}`);
            },
            { scope: Scope.Detail, description: `Custom: ${hotkey}`, conflictBehavior: ConflictBehavior.Replace },
          );
        }
      },
      onCancel: () => {
        stateModel.setProperty("/isRecording", false);
      },
    });

    this._recorder.start();
  }

  onResetRecording(): void {
    this._unregisterDynamic();
    this._destroyRecorder();

    const stateModel = this.getStateModel();
    stateModel.setProperty("/recordedShortcut", "");
    stateModel.setProperty("/isRecording", false);
  }

  override onExit(): void {
    this.getRouter().detachRouteMatched(this._onRouteMatched, this);
    this._stopActiveRecording();
    // destroyAll() unregisters every handle in the group, including _dynamicHandle
    this._hotkeys.destroyAll();
  }

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    if (event.getParameter("name") !== Scope.Detail) {
      this._stopActiveRecording();
    }
  }

  private _stopActiveRecording(): void {
    this._destroyRecorder();
    this.getStateModel().setProperty("/isRecording", false);
  }

  private _unregisterDynamic(): void {
    if (this._dynamicHandle?.isActive) {
      this._dynamicHandle.unregister();
    }
    this._dynamicHandle = null;
  }

  private _destroyRecorder(): void {
    if (this._recorder && !this._recorder.isDestroyed) {
      this._recorder.destroy();
    }
    this._recorder = null;
  }

  private _navBack(): void {
    this._stopActiveRecording();
    this.getRouter().navTo(Scope.HotkeysHub);
  }
}
