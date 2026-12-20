import { findMatchInScope, type MatchContext } from "ui5/hotkeys/internal/dispatch-core";
import { GLOBAL_SCOPE, UnhandledReason } from "ui5/hotkeys/library";
import type { SkipInfo } from "ui5/hotkeys/internal/skip-reason";
import { makeRegistration } from "./test-helpers";

function context(event: KeyboardEvent, options: Partial<MatchContext> = {}): MatchContext {
  return {
    event,
    activeScope: GLOBAL_SCOPE,
    isInput: false,
    popupOpen: false,
    skipInfo: null,
    eligible: (reg) => reg.active,
    ...options,
  };
}

QUnit.module("dispatch-core - findMatchInScope");

QUnit.test("only a matching key returns the first eligible registration", (assert) => {
  const first = makeRegistration("first", "Escape");
  const second = makeRegistration("second", "Escape");
  const candidates = [first, second];
  const key = (name: string) => context(new KeyboardEvent("keydown", { key: name }));
  assert.strictEqual(findMatchInScope(candidates, key("Enter")), null);
  assert.strictEqual(findMatchInScope(candidates, key("Escape")), first);
  first.active = false;
  assert.strictEqual(findMatchInScope(candidates, key("Escape")), second);
});

QUnit.module("dispatch-core - findMatchInScope skip reasons");

QUnit.test("Skips disabled registration (boolean false)", (assert) => {
  const reg = makeRegistration("dis", "Escape", { enabled: false });
  const event = new KeyboardEvent("keydown", { key: "Escape" });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { skipInfo }));

  assert.strictEqual(result, null, "Disabled registration skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "Skip reason is Disabled");
});

QUnit.test("Skips when enabled() function returns false", (assert) => {
  const reg = makeRegistration("fn-dis", "Escape", { enabled: () => false });
  const event = new KeyboardEvent("keydown", { key: "Escape" });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { skipInfo }));

  assert.strictEqual(result, null, "Registration with enabled()→false skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "Skip reason is Disabled");
});

QUnit.test("Treats enabled() that throws as disabled", (assert) => {
  const reg = makeRegistration("err", "Escape", {
    enabled: () => {
      throw new Error("boom");
    },
  });
  const event = new KeyboardEvent("keydown", { key: "Escape" });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { skipInfo }));

  assert.strictEqual(result, null, "Registration with throwing enabled() skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "Skip reason is Disabled");
});

QUnit.test("An ignored repeat retains its owner without invoking the callback", (assert) => {
  const reg = makeRegistration("rep", "Escape", { ignoreRepeat: true });
  const event = new KeyboardEvent("keydown", { key: "Escape", repeat: true });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { skipInfo }));

  assert.strictEqual(result, reg, "The same registration owns the repeated event");
});

QUnit.test("Skips in input when ignoreInputs resolves to true", (assert) => {
  // Plain "A" with ignoreInputs: true → always suppressed in inputs
  const reg = makeRegistration("inp", "A", { ignoreInputs: true, ignoreRepeat: false });
  const event = new KeyboardEvent("keydown", { key: "A" });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { isInput: true, skipInfo }));

  assert.strictEqual(result, null, "Input-suppressed registration skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.InputSuppressed, "Skip reason is InputSuppressed");
});

QUnit.test("Allows Ctrl combo in input with ignoreInputs 'auto'", (assert) => {
  // Ctrl+S with ignoreInputs: "auto" → resolveIgnoreInputs returns false (allow in inputs)
  const reg = makeRegistration("ctrl-s", "Ctrl+S", { ignoreRepeat: false });
  const event = new KeyboardEvent("keydown", { key: "s", ctrlKey: true });

  const result = findMatchInScope([reg], context(event, { isInput: true }));

  assert.strictEqual(result?.id, "ctrl-s", "Ctrl combo allowed in input with auto ignoreInputs");
});

QUnit.test("Skips when popup is open and suppressInPopups is true", (assert) => {
  const reg = makeRegistration("popup", "Escape", { suppressInPopups: true, ignoreRepeat: false });
  const event = new KeyboardEvent("keydown", { key: "Escape" });
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope([reg], context(event, { popupOpen: true, skipInfo }));

  assert.strictEqual(result, null, "Popup-suppressed registration skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.PopupSuppressed, "Skip reason is PopupSuppressed");
});

QUnit.test("Skip priority: highest reason wins across multiple registrations", (assert) => {
  // Input and popup suppression are checked before a command can own repeats.
  const event = new KeyboardEvent("keydown", { key: "A", repeat: true });
  const regs = [
    makeRegistration("r1", "A", { ignoreRepeat: true, ignoreInputs: true, suppressInPopups: false }),
    makeRegistration("r2", "A", { ignoreRepeat: false, ignoreInputs: true, suppressInPopups: false }),
    makeRegistration("r3", "A", { ignoreRepeat: false, ignoreInputs: false, suppressInPopups: true }),
    makeRegistration("r4", "A", { enabled: false, ignoreRepeat: false, ignoreInputs: false }),
  ];
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

  const result = findMatchInScope(regs, context(event, { isInput: true, popupOpen: true, skipInfo }));

  assert.strictEqual(result, null, "All registrations skipped");
  assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "Highest-priority reason (Disabled) wins");
  assert.strictEqual(skipInfo.registration?.id, "r4", "Registration with Disabled reason recorded");
});
