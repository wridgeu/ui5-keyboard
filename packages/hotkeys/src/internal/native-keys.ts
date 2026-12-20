import {
  ACTIVATABLE_INPUT_TYPES,
  getEventTarget,
  isAriaTextInput,
  isInputElement,
  isTextInput,
  NATIVE_POPUP_SELECTOR,
} from "./dom";
import { FLP_SHORTCUTS } from "./constants";
import { getCandidateKeys } from "./match";

const UI5_TOOLS = new Set(["P", "S", "T"]);

/**
 * Some launchpad actions (notably Ctrl+F1 and forwarded iframe keys) do not
 * cancel the DOM event. Keep them available even if it reaches window bubble.
 * Context-specific actions like Ctrl+S in App Finder rely on focus ownership
 * and native cancellation, so Save remains available inside an application.
 */
export function isReservedShortcut(event: KeyboardEvent, inLaunchpad: boolean): boolean {
  const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
  const primary = ctrlKey || metaKey;
  if (!primary && !altKey && (key === "Tab" || key === "F6")) return true;
  if (primary && altKey && shiftKey && UI5_TOOLS.has(key.toUpperCase())) return true;
  return inLaunchpad && isLaunchpadShortcut(event);
}

function isLaunchpadShortcut(event: KeyboardEvent): boolean {
  const { key, code, ctrlKey, metaKey, altKey, shiftKey } = event;
  // Meta is ignored on purpose: the 1.136 renderer and the iframe agent fire Alt+H and Ctrl+F1 with Meta held too.
  let prefix: string;
  if (altKey && !ctrlKey && !shiftKey) prefix = "Alt+";
  else if (altKey) return false;
  else if (ctrlKey) prefix = shiftKey ? "Control+Shift+" : "Control+";
  else if (metaKey && shiftKey) prefix = "Shift+Meta+";
  else return false;

  // Both the FLP renderer and the iframe agent match numeric keyCode. A
  // forwarded action may differ from the character and may not be cancelled.
  // Use this legacy signal only for shell reservations, never for app matching.
  const { keyCode } = event;
  if (keyCode === 188 && FLP_SHORTCUTS.has(prefix + ",")) return true;
  if (keyCode === 112 && FLP_SHORTCUTS.has(prefix + "F1")) return true;
  if (keyCode >= 65 && keyCode <= 90 && FLP_SHORTCUTS.has(prefix + String.fromCharCode(keyCode))) return true;

  // A physical KeyA can type Q, whereas Option+H can produce a symbol.
  if (getCandidateKeys(event).some((candidate) => FLP_SHORTCUTS.has(prefix + candidate))) return true;
  return code === "Comma" && !/\p{L}/u.test(key) && FLP_SHORTCUTS.has(prefix + ",");
}

const NAVIGATION = new Set(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);
const COMPOSITE = new Set([
  "grid",
  "treegrid",
  "tree",
  "listbox",
  "menu",
  "menubar",
  "tablist",
  "radiogroup",
  "toolbar",
]);
// sap.m.Tree uses arrows and activation, but leaves plain letters unclaimed.
// A tree with its own typeahead can still consume them before window bubble.
const TYPEAHEAD = new Set(["listbox", "menu", "menubar"]);
const ACTIVATABLE = new Set([
  "button",
  "checkbox",
  "radio",
  "switch",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "tab",
  "treeitem",
  "gridcell",
]);
const ADJUSTABLE = new Set(["slider", "spinbutton", "scrollbar", "separator"]);

const FIELD_MODIFIER_KEYS = new Set(["a", "c", "v", "x", "y", "z", "backspace", "delete", "insert"]);

function isFieldShortcut(event: KeyboardEvent): boolean {
  const target = getEventTarget(event);
  // Read-only inputs (native and ARIA) still need selection, copy, navigation and value help.
  if (
    !(isTextInput(target) || target instanceof HTMLTextAreaElement || isAriaTextInput(target) || isInputElement(target))
  )
    return false;
  const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
  if (NAVIGATION.has(key)) return true;
  if (shiftKey && (key === "Insert" || key === "Delete")) return true;
  if (altKey) return !ctrlKey && !metaKey && (key === "Backspace" || key === "Delete");
  if (ctrlKey || metaKey) return FIELD_MODIFIER_KEYS.has(key.toLowerCase());
  return key === "F4" && !shiftKey;
}

function usesActivation(element: Element, role: string, key: string): boolean {
  if (element.matches("button, summary") || ACTIVATABLE.has(role)) return true;
  if (element instanceof HTMLInputElement && ACTIVATABLE_INPUT_TYPES.has(element.type.toLowerCase())) {
    return true;
  }
  return key === "Enter" && (element.matches("a[href]") || role === "link");
}

const ESCAPE_OVERLAY_SELECTOR = `${NATIVE_POPUP_SELECTOR}, [aria-haspopup]:not([aria-haspopup="false"])[aria-expanded="true"], [role="dialog"], [role="alertdialog"], [role="menu"]`;

/** Keys a focused native or ARIA widget needs even when it does not cancel the event. */
export function isControlShortcut(event: KeyboardEvent): boolean {
  if (isFieldShortcut(event)) return true;
  const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
  const path = event.composedPath();
  const plain = !ctrlKey && !metaKey && !altKey;
  // UI5 closes popups on Escape without modifiers only (sapescape).
  if (key === "Escape") {
    return (
      plain &&
      !shiftKey &&
      path.some((element) => element instanceof Element && element.matches(ESCAPE_OVERLAY_SELECTOR))
    );
  }

  const activation = plain && (key === "Enter" || key === " ");
  const navigation = NAVIGATION.has(key);
  const printable = plain && key.length === 1;
  if (!navigation && !activation && !printable) return false;

  return path.some((element) => {
    if (!(element instanceof Element)) return false;
    if (element instanceof HTMLSelectElement) return true;
    const role = element.getAttribute("role")?.toLowerCase() ?? "";
    if (activation && usesActivation(element, role, key)) return true;
    if (navigation && (ADJUSTABLE.has(role) || role === "combobox")) return true;
    // Alt+ArrowDown and Meta+Arrow are not item navigation, so the app may bind them.
    if ((activation || (navigation && !altKey && !metaKey)) && COMPOSITE.has(role)) return true;
    return printable && TYPEAHEAD.has(role);
  });
}
