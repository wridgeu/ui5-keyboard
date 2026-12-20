import { recordSkip, type SkipInfo } from "ui5/hotkeys/internal/hotkey-matcher";
import { UnhandledReason } from "ui5/hotkeys/library";
import { makeRegistration } from "./test-helpers";

QUnit.module("skip-reason - recordSkip");

[null, undefined].forEach((value) =>
  QUnit.test(`No-op when skipInfo is ${value}`, (assert) => {
    const enabled = sinon.stub().returns(true);
    recordSkip(value, UnhandledReason.Disabled, makeRegistration("a", "Escape", { enabled }));
    assert.ok(enabled.notCalled, "No diagnostics means no predicate evaluation");
  }),
);

QUnit.test("Equal-priority reason does not overwrite", (assert) => {
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };
  recordSkip(skipInfo, UnhandledReason.InputSuppressed, makeRegistration("first"));

  recordSkip(skipInfo, UnhandledReason.InputSuppressed, makeRegistration("second"));

  assert.strictEqual(skipInfo.reason, UnhandledReason.InputSuppressed, "Reason unchanged");
  assert.strictEqual(skipInfo.registration?.id, "first", "First registration kept");
});

QUnit.test(
  "Full ascending priority chain: NoMatch → TargetMismatch → RepeatIgnored → InputSuppressed → PopupSuppressed → Disabled",
  (assert) => {
    const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };

    recordSkip(skipInfo, UnhandledReason.TargetMismatch, makeRegistration("target"));
    assert.strictEqual(skipInfo.reason, UnhandledReason.TargetMismatch, "NoMatch → TargetMismatch");
    assert.strictEqual(skipInfo.registration?.id, "target", "Registration updated");

    recordSkip(skipInfo, UnhandledReason.RepeatIgnored, makeRegistration("repeat"));
    assert.strictEqual(skipInfo.reason, UnhandledReason.RepeatIgnored, "TargetMismatch → RepeatIgnored");
    assert.strictEqual(skipInfo.registration?.id, "repeat", "Registration updated");

    recordSkip(skipInfo, UnhandledReason.InputSuppressed, makeRegistration("input"));
    assert.strictEqual(skipInfo.reason, UnhandledReason.InputSuppressed, "RepeatIgnored → InputSuppressed");
    assert.strictEqual(skipInfo.registration?.id, "input", "Registration updated");

    recordSkip(skipInfo, UnhandledReason.PopupSuppressed, makeRegistration("popup"));
    assert.strictEqual(skipInfo.reason, UnhandledReason.PopupSuppressed, "InputSuppressed → PopupSuppressed");
    assert.strictEqual(skipInfo.registration?.id, "popup", "Registration updated");

    recordSkip(skipInfo, UnhandledReason.Disabled, makeRegistration("disabled"));
    assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "PopupSuppressed → Disabled");
    assert.strictEqual(skipInfo.registration?.id, "disabled", "Registration updated");
  },
);

QUnit.test("Downgrade attempts after Disabled are all rejected", (assert) => {
  const skipInfo: SkipInfo = { reason: UnhandledReason.NoMatch };
  recordSkip(skipInfo, UnhandledReason.Disabled, makeRegistration("top"));

  recordSkip(skipInfo, UnhandledReason.PopupSuppressed, makeRegistration("popup"));
  recordSkip(skipInfo, UnhandledReason.InputSuppressed, makeRegistration("input"));
  recordSkip(skipInfo, UnhandledReason.RepeatIgnored, makeRegistration("repeat"));

  assert.strictEqual(skipInfo.reason, UnhandledReason.Disabled, "Reason stays at Disabled");
  assert.strictEqual(skipInfo.registration?.id, "top", "Original registration preserved");
});
