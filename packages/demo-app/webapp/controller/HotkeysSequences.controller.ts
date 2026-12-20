import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
import type { HotkeyRegistrationHandle, SequencePendingCallback } from "ui5/hotkeys/types";
import { Scope } from "../constants";
import BaseController from "./BaseController";
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";

/** Show the hint until the next step expires. */
const SEQUENCE_TIMEOUT = 1000;

/**
 * Hotkeys sequence scenario demo.
 *
 * @namespace demo.hotkeys.controller
 */
export default class HotkeysSequences extends BaseController {
  private _hotkeys!: RegistrationGroup;
  private _sequences!: HotkeyRegistrationHandle[];
  private _pendingTimer?: ReturnType<typeof setTimeout>;

  override onInit(): void {
    this._hotkeys = this.getTypedComponent().getHotkeyManager().createGroup();

    const stateModel = this.getStateModel();
    stateModel.setProperty("/sequenceStatus", "");

    const nextKeys = new Set<string>();
    const onPending: SequencePendingCallback = ({ completedSteps, totalSteps, nextKey }) => {
      // Both callbacks run on the same G press. Collect their continuations for one hint.
      if (nextKeys.size === 0) queueMicrotask(() => nextKeys.clear());
      nextKeys.add(nextKey);
      clearTimeout(this._pendingTimer);
      stateModel.setProperty(
        "/sequenceStatus",
        `Waiting for next key (${completedSteps}/${totalSteps}) - press ${[...nextKeys].join(" or ")}`,
      );
      this._pendingTimer = setTimeout(() => stateModel.setProperty("/sequenceStatus", ""), SEQUENCE_TIMEOUT);
    };

    this._sequences = [
      { hotkey: "G I", description: "Go to Inbox" },
      { hotkey: "G S", description: "Go to Settings" },
    ].map(({ hotkey, description }) =>
      this._hotkeys.register(
        hotkey,
        () => {
          this._clearHint();
          stateModel.setProperty("/lastAction", `Sequence: ${hotkey}`);
          this.getTypedComponent().showFeedback(`Sequence ${hotkey} fired`);
        },
        { scope: Scope.HotkeysSequences, description, timeout: SEQUENCE_TIMEOUT, onPending },
      ),
    );
  }

  onToggleShortcuts(event: CheckBox$SelectEvent): void {
    const enabled = event.getSource().getSelected();
    for (const sequence of this._sequences) sequence.setOptions({ enabled });
    if (!enabled) this._clearHint();
  }

  onNavBack(): void {
    this.getRouter().navTo(Scope.HotkeysHub);
  }

  override onExit(): void {
    this._hotkeys.destroyAll();
    clearTimeout(this._pendingTimer);
  }

  private _clearHint(): void {
    clearTimeout(this._pendingTimer);
    this.getStateModel().setProperty("/sequenceStatus", "");
  }
}
