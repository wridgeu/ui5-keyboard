import type { CanonicalModifier } from "../types";

/**
 * Set of modifier key names as reported by `KeyboardEvent.key`.
 * Used to filter out modifier-only presses in event guards.
 *
 * @since 0.1.0
 */
export const MODIFIER_KEYS: ReadonlySet<string> = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph"]);

/**
 * Global FLP shell shortcuts shared by validation and dispatch.
 * Source: `sap/ushell/renderer/AccessKeysHandler.js` (SAPUI5 1.136-1.154).
 * Context-dependent shell shortcuts (`Ctrl+S` in App Finder, `Ctrl+Enter` in
 * Home/Spaces edit mode) are omitted here so apps can bind them normally.
 */
export const FLP_SHORTCUTS: ReadonlyMap<string, string> = new Map([
  ["Alt+A", "App Finder (FLP)"],
  ["Alt+F", "Focus search (FLP)"],
  ["Alt+H", "Focus home (FLP)"],
  ["Alt+M", "User actions (FLP)"],
  ["Alt+N", "Notifications (FLP)"],
  ["Alt+S", "Focus settings (FLP)"],
  ["Control+,", "Settings (FLP)"],
  ["Control+F1", "Keyboard shortcuts (FLP)"],
  ["Control+Shift+F", "Search (FLP)"],
  ["Shift+Meta+F", "Search (FLP, Mac)"],
]);

/**
 * Canonical modifier order for normalization: Control, Alt, Shift, Meta.
 *
 * @since 0.1.0
 */
export const MODIFIER_ORDER: readonly CanonicalModifier[] = ["Control", "Alt", "Shift", "Meta"];

/**
 * Maps common modifier aliases to their canonical form.
 * "Mod" is a pseudo-modifier resolved at runtime based on platform.
 *
 * @since 0.1.0
 */
export const MODIFIER_ALIASES: Readonly<Record<string, CanonicalModifier | "Mod">> = {
  Control: "Control",
  control: "Control",
  Ctrl: "Control",
  ctrl: "Control",
  Shift: "Shift",
  shift: "Shift",
  Alt: "Alt",
  alt: "Alt",
  Option: "Alt",
  option: "Alt",
  Meta: "Meta",
  meta: "Meta",
  Command: "Meta",
  command: "Meta",
  Cmd: "Meta",
  cmd: "Meta",
  Mod: "Mod",
  mod: "Mod",
};

const MODIFIER_ALIAS_LOOKUP: ReadonlyMap<string, CanonicalModifier | "Mod"> = new Map(
  Object.entries(MODIFIER_ALIASES).map(([alias, canonical]) => [alias.toLowerCase(), canonical]),
);

/** Case-insensitive lookup for a modifier token. */
export function lookupModifierAlias(token: string): CanonicalModifier | "Mod" | undefined {
  return MODIFIER_ALIAS_LOOKUP.get(token.toLowerCase());
}

/**
 * Maps common key name aliases to their canonical `event.key` values.
 *
 * @since 0.1.0
 */
export const KEY_ALIASES: Readonly<Record<string, string>> = {
  Esc: "Escape",
  esc: "Escape",
  escape: "Escape",
  Return: "Enter",
  return: "Enter",
  enter: "Enter",
  " ": "Space",
  space: "Space",
  Space: "Space",
  Spacebar: "Space",
  spacebar: "Space",
  Del: "Delete",
  del: "Delete",
  delete: "Delete",
  Ins: "Insert",
  ins: "Insert",
  Up: "ArrowUp",
  up: "ArrowUp",
  Down: "ArrowDown",
  down: "ArrowDown",
  Left: "ArrowLeft",
  left: "ArrowLeft",
  Right: "ArrowRight",
  right: "ArrowRight",
  PgUp: "PageUp",
  pgup: "PageUp",
  PgDn: "PageDown",
  pgdn: "PageDown",
  BS: "Backspace",
  bs: "Backspace",
  Plus: "+",
  plus: "+",
  Minus: "-",
  minus: "-",
  Tab: "Tab",
  tab: "Tab",
};

/**
 * macOS modifier display symbols (concatenated without separator).
 *
 * @since 0.1.0
 */
export const MAC_MODIFIER_SYMBOLS = {
  Control: "\u2303",
  Alt: "\u2325",
  Shift: "\u21E7",
  Meta: "\u2318",
} as const satisfies Record<CanonicalModifier, string>;

/**
 * Windows/Linux modifier display labels (joined with "+").
 *
 * @since 0.1.0
 */
export const STANDARD_MODIFIER_LABELS = {
  Control: "Ctrl",
  Alt: "Alt",
  Shift: "Shift",
  Meta: "Win",
} as const satisfies Record<CanonicalModifier, string>;

/**
 * Display symbols for special keys.
 *
 * @since 0.1.0
 */
export const KEY_DISPLAY_SYMBOLS: Readonly<Record<string, string>> = {
  ArrowUp: "\u2191",
  ArrowDown: "\u2193",
  ArrowLeft: "\u2190",
  ArrowRight: "\u2192",
  Enter: "\u21B5",
  Escape: "Esc",
  Backspace: "\u232B",
  Delete: "\u2326",
  Tab: "\u21E5",
  Space: "\u2423",
};

/** Canonical special key names recognized by normalization and validation. */
export const CANONICAL_SPECIAL_KEYS: readonly string[] = [
  "Escape",
  "Enter",
  "Space",
  "Tab",
  "Backspace",
  "Delete",
  "Insert",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Pause",
  "PrintScreen",
  "ContextMenu",
];

const KEY_ALIAS_LOOKUP: ReadonlyMap<string, string> = new Map([
  ...CANONICAL_SPECIAL_KEYS.map((key): [string, string] => [key.toLowerCase(), key]),
  ...Object.entries(KEY_ALIASES).map(([alias, canonical]): [string, string] => [alias.toLowerCase(), canonical]),
]);

/** True when no modifier key (`ctrl`, `alt`, `shift`, `meta`) is held on the event. */
export function hasNoModifiers(event: KeyboardEvent): boolean {
  return !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey;
}

/** True for IME composition, unmodified dead keys, unidentified keys, and bare modifier presses. */
export function isNonActionKeyEvent(event: KeyboardEvent): boolean {
  const { key } = event;
  return (
    event.isComposing ||
    event.keyCode === 229 ||
    !key ||
    key === "Process" ||
    (key === "Dead" && !event.altKey && !event.ctrlKey && !event.metaKey) ||
    key === "Unidentified" ||
    MODIFIER_KEYS.has(key)
  );
}

/**
 * Normalize a key name by applying aliases and casing conventions.
 *
 * - Known aliases and canonical special keys are resolved case-insensitively (`esc` -> `Escape`, `insert` -> `Insert`).
 * - Single characters are uppercased only when uppercasing preserves single-character length (avoiding `ß` -> `SS`).
 * - Function keys are normalized (`f5` -> `F5`).
 *
 * @since 0.1.0
 */
export function normalizeKeyName(key: string): string {
  const canonical = KEY_ALIAS_LOOKUP.get(key.toLowerCase());
  if (canonical !== undefined) return canonical;

  if (key.length === 1) {
    const upper = key.toUpperCase();
    return upper.length === 1 ? upper : key;
  }

  const fnMatch = /^[fF]([1-9]|1\d|2[0-4])$/.exec(key);
  if (fnMatch) {
    return `F${fnMatch[1]}`;
  }

  return key;
}
