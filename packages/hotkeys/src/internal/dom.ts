import type { ParsedHotkey } from "../types";

/**
 * Set of `<input>` types that are considered editable text fields.
 * Button-like inputs (button, submit, reset) and non-text inputs
 * (checkbox, radio, hidden, file, image, range, color) are excluded.
 */
const EDITABLE_INPUT_TYPES: ReadonlySet<string> = new Set([
  "text",
  "password",
  "email",
  "number",
  "search",
  "tel",
  "url",
  "date",
  "datetime-local",
  "month",
  "week",
  "time",
]);

/**
 * Set of `<input>` types that are non-text interactive controls (activated with Space/Enter or arrows).
 */
export const ACTIVATABLE_INPUT_TYPES: ReadonlySet<string> = new Set([
  "checkbox",
  "radio",
  "range",
  "button",
  "submit",
  "reset",
  "image",
  "file",
  "color",
]);

const EDITABLE_ARIA_SELECTOR = '[role="textbox"], [role="searchbox"], [role="combobox"]';

/** Selector matching open native `<dialog>` and Popover API overlays when supported. */
export const NATIVE_POPUP_SELECTOR =
  typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("selector(:popover-open)")
    ? "dialog[open], :popover-open"
    : "dialog[open]";

/** Like `Element.closest`, but continues across ShadowRoot boundaries. */
function closestAcrossShadow(element: Element, selector: string): Element | null {
  for (let current: Element | null = element; current;) {
    const match = current.closest(selector);
    if (match) return match;
    const root = current.getRootNode();
    current = root instanceof ShadowRoot ? root.host : null;
  }
  return null;
}

/**
 * Get the actual event target, accounting for Shadow DOM retargeting.
 *
 * In Shadow DOM, `event.target` is retargeted to the shadow host.
 * `event.composedPath()[0]` returns the original target inside the shadow tree.
 */
export function getEventTarget(event: Event): EventTarget | null {
  return event.composedPath()[0] ?? event.target;
}

/** An `<input>` that holds text, including a read-only one. */
export function isTextInput(target: EventTarget | null): target is HTMLInputElement {
  return target instanceof HTMLInputElement && EDITABLE_INPUT_TYPES.has((target.type || "text").toLowerCase());
}

/** An element inside an ARIA `textbox`, `searchbox`, or `combobox` (crossing ShadowRoot), including read-only ones. */
export function isAriaTextInput(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && closestAcrossShadow(target, EDITABLE_ARIA_SELECTOR) !== null;
}

/**
 * Determine whether an event target is an editable input element
 * where single-key shortcuts should typically be suppressed.
 *
 * Returns `true` for:
 * - `<input>` with an editable text type (text, password, email, number, etc.)
 *   that is not `readonly`
 * - `<textarea>` that is not `readonly`
 * - `<select>` (native single-key type-ahead)
 * - Any element with `contentEditable` active (including inherited)
 * - An element inside `role="textbox"`, `role="searchbox"` or `role="combobox"`
 *
 * Returns `false` for:
 * - `<input type="button|submit|reset|checkbox|radio|hidden|file|image|range|color">`
 * - `<input readonly>` and `<textarea readonly>` (text cannot be entered, so hotkeys should fire)
 * - Non-editable elements
 * - `null` / non-Element targets
 */
export function isInputElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }

  if (target instanceof HTMLInputElement) return isTextInput(target) && !target.readOnly;

  if (target instanceof HTMLTextAreaElement) {
    return !target.readOnly;
  }

  // <select> has native single-key type-ahead; a letter shortcut must not
  // pre-empt the browser matching an option that starts with that letter.
  if (target instanceof HTMLSelectElement) {
    return true;
  }

  // contentEditable (handles inheritance via the property, not the attribute)
  if (target.isContentEditable) {
    return true;
  }

  const ariaInput = closestAcrossShadow(target, EDITABLE_ARIA_SELECTOR);
  return ariaInput !== null && ariaInput.getAttribute("aria-readonly") !== "true";
}

/**
 * Resolve the `ignoreInputs` option for a given hotkey.
 *
 * When set to `"auto"`:
 * - Ctrl/Meta combos and Escape → `false` (allow in inputs)
 * - Single keys and Alt/Shift-only combos → `true` (suppress in inputs)
 */
export function resolveIgnoreInputs(option: boolean | "auto", hotkey: ParsedHotkey): boolean {
  if (option !== "auto") return option;
  return !(hotkey.ctrl || hotkey.meta || hotkey.key === "Escape");
}
