import UIComponent from "sap/ui/core/UIComponent";
import Log from "sap/base/Log";
import type JSONModel from "sap/ui/model/json/JSONModel";
import InstanceManager from "sap/m/InstanceManager";
import MessageToast from "sap/m/MessageToast";
import Popup from "sap/ui/core/Popup";
import HotkeyManager from "ui5/hotkeys/HotkeyManager";
import {
  EMOJI_LAYOUT,
  IP_ADDRESS_LAYOUT,
  CURRENCY_LAYOUT,
  ICON_LABEL_LAYOUT,
  HOUSE_ACCENTS,
  POLISH_ACCENTS,
} from "./layouts/custom-layouts";

/**
 * @name demo.hotkeys.Component
 */
export default class Component extends UIComponent {
  public static metadata = {
    manifest: "json",
    interfaces: ["sap.ui.core.IAsyncContentCreation"],
  };

  private _hotkeyManager?: HotkeyManager;
  private _feedback!: WeakSet<object>;

  override init(): void {
    super.init();

    // SAFETY: manifest.json declares both JSON models and UI5 owns their lifetime.
    const stateModel = this.getModel("state") as JSONModel;
    const layouts = this.getModel("layouts") as JSONModel;
    layouts.setData({
      emoji: EMOJI_LAYOUT,
      ipAddress: IP_ADDRESS_LAYOUT,
      currency: CURRENCY_LAYOUT,
      iconLabel: ICON_LABEL_LAYOUT,
      houseAccents: HOUSE_ACCENTS,
      polishAccents: POLISH_ACCENTS,
    });

    this._feedback = new WeakSet();
    this._hotkeyManager = new HotkeyManager({
      component: this,
      isPopoverBlocking: (popover) => !this._feedback.has(popover),
    });
    const shortcuts = this._hotkeyManager.createGroup();
    const router = this.getRouter();
    shortcuts.enableRouterIntegration(router);

    const syncScope = () => {
      stateModel.setProperty("/activeScope", this.getHotkeyManager().getActiveScope());
    };
    router.attachRouteMatched(syncScope);
    router.attachBypassed(syncScope);

    shortcuts.register("Mod+S", (_event, { scope }) => stateModel.setProperty("/lastAction", `Save (${scope})`), {
      description: "Save",
    });
    shortcuts.register("Escape", () => stateModel.setProperty("/lastAction", "Cancel / Close"), {
      description: "Cancel / Close",
      preventDefault: false,
      stopPropagation: false,
    });

    router.attachTitleChanged((event) => {
      const title = event.getParameter("title");
      if (title) document.title = title;
    });

    // JSONModel replaces the whole fixture on load. Let it settle before a deep-linked
    // controller writes to it. The component may have left the launchpad in the meantime.
    void stateModel
      .dataLoaded()
      .then(() => {
        if (!this.isDestroyed()) router.initialize();
      })
      .catch((error: unknown) => {
        Log.error("Failed to start routing", error instanceof Error ? error : String(error), "demo.hotkeys.Component");
      });
  }

  getHotkeyManager(): HotkeyManager {
    if (!this._hotkeyManager) throw new Error("Hotkeys are only available during the component lifetime.");
    return this._hotkeyManager;
  }

  /** Exempt only the feedback popup created by this call, including in the shared FLP window. */
  showFeedback(text: string): void {
    const before = new Set(InstanceManager.getOpenPopovers());
    MessageToast.show(text);
    for (const entry of InstanceManager.getOpenPopovers()) {
      if (!before.has(entry) && entry instanceof Popup) this._feedback.add(entry);
    }
  }

  override onDeactivate(): void {
    this._hotkeyManager?.setActive(false);
  }

  override onActivate(): void {
    this._hotkeyManager?.setActive(true);
  }

  // FLP also supports the suspend/restore contract for apps kept alive by the shell.
  suspend(): void {
    this._hotkeyManager?.setActive(false);
  }

  restore(): void {
    this._hotkeyManager?.setActive(true);
  }

  override exit(): void {
    // FLP can retain the most recently closed component until the next launch.
    this._hotkeyManager?.destroy();
    this._hotkeyManager = undefined;
  }
}
