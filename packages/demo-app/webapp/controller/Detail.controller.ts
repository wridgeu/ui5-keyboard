import type Router from "sap/ui/core/routing/Router";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import { Scope } from "../constants";
import BaseController from "./BaseController";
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
  private _hotkeys!: RegistrationGroup;
  /** Kept from onInit: the component may already have dropped its router when the view is destroyed. */
  private _router!: Router;
  private _recorder!: HotkeyRecorder;
  private _dynamicHandle: HotkeyRegistrationHandle | null = null;

  override onInit(): void {
    const manager = this.getTypedComponent().getHotkeyManager();
    this._hotkeys = manager.createGroup();
    const stateModel = this.getStateModel();
    this._router = this.getRouter();
    this._router.attachRouteMatched(this._onRouteMatched, this);

    this._hotkeys.register(
      "F5",
      () => {
        stateModel.setProperty("/lastAction", "Refresh (Detail View)");
        this.getTypedComponent().showFeedback("F5: Refresh from Detail View");
      },
      {
        scope: Scope.Detail,
        description: "Refresh (Detail View)",
      },
    );

    this._hotkeys.register("Mod+B", () => this.onNavBack(), {
      scope: Scope.Detail,
      description: "Navigate Back",
    });

    this._recorder = manager.createRecorder({
      onRecord: (hotkey) => {
        stateModel.setProperty("/recordedShortcut", hotkey || "(cleared)");
        stateModel.setProperty("/isRecording", false);

        this._dynamicHandle?.unregister();
        this._dynamicHandle = null;

        if (hotkey) {
          this._dynamicHandle = this._hotkeys.register(
            hotkey,
            () => {
              stateModel.setProperty("/lastAction", `Custom shortcut: ${hotkey}`);
              this.getTypedComponent().showFeedback(`Custom shortcut fired: ${hotkey}`);
            },
            { scope: Scope.Detail, description: `Custom: ${hotkey}`, conflictBehavior: ConflictBehavior.Replace },
          );
        }
      },
      onCancel: () => {
        stateModel.setProperty("/isRecording", false);
      },
    });
  }

  onNavBack(): void {
    this._recorder.cancel();
    this.getRouter().navTo(Scope.HotkeysHub);
  }

  onStartRecording(): void {
    this._recorder.start();
    this.getStateModel().setProperty("/isRecording", this._recorder.isRecording);
  }

  onResetRecording(): void {
    this._recorder.cancel();
    this._dynamicHandle?.unregister();
    this._dynamicHandle = null;
    this.getStateModel().setProperty("/recordedShortcut", "");
  }

  override onExit(): void {
    this._router.detachRouteMatched(this._onRouteMatched, this);
    this._recorder.cancel();
    this._recorder.destroy();
    this._hotkeys.destroyAll();
  }

  private _onRouteMatched(event: Router$RouteMatchedEvent): void {
    if (event.getParameter("name") !== Scope.Detail) this._recorder.cancel();
  }
}
