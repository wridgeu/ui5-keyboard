import { KEY_ALIASES, MODIFIER_ALIASES, normalizeKeyName } from "ui5/hotkeys/constants";
import { formatForDisplay } from "ui5/hotkeys/format";
import { parseHotkey } from "ui5/hotkeys/parse";
import { Platform } from "ui5/hotkeys/library";

QUnit.module("constants - normalizeKeyName");

QUnit.test("object prototype names stay ordinary unknown keys in parsing and display", (assert) => {
  for (const name of ["constructor", "toString", "__proto__"]) {
    assert.strictEqual(normalizeKeyName(name), name);
    assert.strictEqual(parseHotkey("Ctrl+" + name, Platform.Windows).key, name);
    assert.strictEqual(formatForDisplay("Ctrl+" + name, Platform.Windows), "Ctrl+" + name);
  }
});

QUnit.test("Single letter is uppercased", (assert) => {
  assert.strictEqual(normalizeKeyName("a"), "A");
  assert.strictEqual(normalizeKeyName("z"), "Z");
  assert.strictEqual(normalizeKeyName("A"), "A");
});

QUnit.test("the public alias table and case-insensitive parser support legacy spellings", (assert) => {
  for (const [alias, key] of [
    ["Esc", "Escape"],
    ["Return", "Enter"],
    ["Space", "Space"],
    ["Spacebar", "Space"],
    ["Del", "Delete"],
    ["Ins", "Insert"],
    ["Up", "ArrowUp"],
    ["Down", "ArrowDown"],
    ["Left", "ArrowLeft"],
    ["Right", "ArrowRight"],
    ["PgUp", "PageUp"],
    ["PgDn", "PageDown"],
    ["BS", "Backspace"],
    ["Plus", "+"],
    ["Minus", "-"],
    ["Tab", "Tab"],
  ] as const) {
    assert.strictEqual(KEY_ALIASES[alias], key, `direct lookup of ${alias}`);
    assert.strictEqual(normalizeKeyName(alias.toUpperCase()), key, `uppercase ${alias}`);
  }
  assert.strictEqual(normalizeKeyName(" "), "Space");
  assert.strictEqual(normalizeKeyName("enter"), "Enter");
  assert.strictEqual(normalizeKeyName("escape"), "Escape");
  assert.strictEqual(normalizeKeyName("delete"), "Delete");
});

QUnit.test("modifier aliases work both as exported names and in mixed-case shortcuts", (assert) => {
  for (const [alias, modifier] of [
    ["Control", "Control"],
    ["Ctrl", "Control"],
    ["Shift", "Shift"],
    ["Alt", "Alt"],
    ["Option", "Alt"],
    ["Meta", "Meta"],
    ["Command", "Meta"],
    ["Cmd", "Meta"],
    ["Mod", "Mod"],
  ] as const) {
    assert.strictEqual(MODIFIER_ALIASES[alias], modifier, alias);
    assert.deepEqual(
      parseHotkey(`${alias.toUpperCase()}+K`, Platform.Mac).modifiers,
      [modifier === "Mod" ? "Meta" : modifier],
      alias,
    );
  }
});

QUnit.test("Function keys F1-F24 are uppercased, out-of-range ones pass through", (assert) => {
  assert.strictEqual(normalizeKeyName("f1"), "F1");
  assert.strictEqual(normalizeKeyName("f5"), "F5");
  assert.strictEqual(normalizeKeyName("f24"), "F24");
  assert.strictEqual(normalizeKeyName("F0"), "F0", "F0 passes through unchanged");
  assert.strictEqual(normalizeKeyName("f0"), "f0", "f0 passes through unchanged");
  assert.strictEqual(normalizeKeyName("F25"), "F25", "F25 passes through unchanged");
  assert.strictEqual(normalizeKeyName("F99"), "F99", "F99 passes through unchanged");
});

QUnit.test("Canonical key names are preserved", (assert) => {
  assert.strictEqual(normalizeKeyName("Escape"), "Escape");
  assert.strictEqual(normalizeKeyName("Enter"), "Enter");
  assert.strictEqual(normalizeKeyName("Tab"), "Tab");
  assert.strictEqual(normalizeKeyName("NumpadDecimal"), "NumpadDecimal");
});
