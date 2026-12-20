import Log from "sap/base/Log";
import type InstanceManager from "sap/m/InstanceManager";
import type { HotkeyManagerOptions } from "../types";
import { observeRejection } from "./callbacks";
import { NATIVE_POPUP_SELECTOR } from "./dom";

export function hasOpenPopup(
  isPopoverBlocking?: HotkeyManagerOptions["isPopoverBlocking"],
  event?: KeyboardEvent,
): boolean {
  // On 1.136 sap.m.Menu renders a sap.ui.unified.Menu. This popup never
  // registers with InstanceManager. Check the focused menu or native overlay, not the entire DOM.
  if (
    event
      ?.composedPath()
      .some(
        (node) =>
          node instanceof Element &&
          (node.getAttribute("role")?.toLowerCase() === "menu" || node.matches(NATIVE_POPUP_SELECTOR)),
      )
  )
    return true;
  // SAFETY: the synchronous lookup returns undefined until a host loads sap.m.
  const instanceManager = sap.ui.require("sap/m/InstanceManager") as typeof InstanceManager | undefined;
  if (!instanceManager) return false;
  if (instanceManager.hasOpenDialog()) return true;
  if (!isPopoverBlocking) return instanceManager.hasOpenPopover();
  try {
    return instanceManager.getOpenPopovers().some((popover) => {
      const blocks = isPopoverBlocking(popover);
      if (typeof blocks !== "boolean") observeRejection(blocks, "isPopoverBlocking", "ui5.hotkeys");
      return blocks !== false;
    });
  } catch (error) {
    Log.warning("Could not classify open popover", String(error), "ui5.hotkeys");
    return true;
  }
}
