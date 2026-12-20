import HotkeyRecorder from "ui5/hotkeys/HotkeyRecorder";
import { Platform } from "ui5/hotkeys/library";
import type HotkeyManager from "ui5/hotkeys/HotkeyManager";
import { createHotkeyManager, destroyHotkeyManager, fireBlur, fireKey, fireKeyOn, fireKeyUp } from "./test-helpers";

let manager: HotkeyManager;

QUnit.module("HotkeyRecorder", {
  beforeEach() {
    manager = createHotkeyManager();
  },
  afterEach: destroyHotkeyManager,
});

QUnit.test("Start enables recording", (assert) => {
  const recorder = manager.createRecorder({ onRecord: () => {} });
  assert.notOk(recorder.isRecording, "Not recording initially");

  recorder.start();
  assert.ok(recorder.isRecording, "Recording after start()");

  recorder.stop();
  assert.notOk(recorder.isRecording, "Not recording after stop()");
});

QUnit.test("Recording leaves button activation and toolbar navigation to the focused control", (assert) => {
  const button = document.createElement("button");
  const toolbar = document.createElement("div");
  toolbar.setAttribute("role", "toolbar");
  const tool = document.createElement("button");
  toolbar.append(tool);
  document.getElementById("qunit-fixture")!.append(button, toolbar);
  const onRecord = sinon.spy();
  const recorder = manager.createRecorder({ onRecord });

  button.focus();
  recorder.start();
  assert.notOk(fireKeyOn(button, "Enter").defaultPrevented, "Enter remains available to the button");
  assert.notOk(fireKeyOn(button, " ").defaultPrevented, "Space remains available to the button");
  tool.focus();
  assert.notOk(fireKeyOn(tool, "ArrowRight").defaultPrevented, "The toolbar keeps its arrow keys");
  assert.ok(fireKeyOn(tool, "k").defaultPrevented, "The recorder still accepts an unclaimed key");
  assert.deepEqual(onRecord.args, [["K"]]);
});

QUnit.test("Tab and Shift+Tab leave the session and keep native focus navigation", (assert) => {
  let cancelled = 0;
  const onRecord = sinon.spy();
  const recorder = manager.createRecorder({ onRecord, onCancel: () => cancelled++ });
  for (const shiftKey of [true, false]) {
    recorder.start();
    assert.notOk(fireKey("Tab", { shiftKey }).defaultPrevented);
    assert.notOk(recorder.isRecording);
  }
  assert.strictEqual(cancelled, 2);
  assert.ok(onRecord.notCalled);
});

QUnit.test("recordTab is an explicit opt-in and still yields to native handlers and editable fields", (assert) => {
  const calls: string[] = [];
  const recorder = manager.createRecorder({
    recordTab: true,
    onRecord: (key) => calls.push(key),
    onCancel: () => calls.push("cancel"),
  });
  const input = document.createElement("input");
  document.body.append(input);
  try {
    recorder.start();
    assert.ok(fireKey("Tab", { shiftKey: true }).defaultPrevented);
    assert.deepEqual(calls, ["Shift+Tab"]);
    recorder.start();
    assert.notOk(fireKeyOn(input, "Tab").defaultPrevented);
    assert.deepEqual(calls, ["Shift+Tab", "cancel"]);
    recorder.start();
    document.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
    fireKey("Tab");
    assert.ok(recorder.isRecording);
    assert.ok(fireKey("Tab").defaultPrevented);
    assert.deepEqual(calls, ["Shift+Tab", "cancel", "Tab"]);
  } finally {
    input.remove();
  }
});

QUnit.test("typing and composition are not recorded or swallowed, and blur cancels", (assert) => {
  const input = document.createElement("input");
  document.body.append(input);
  try {
    let cancelled = 0;
    const onRecord = sinon.spy();
    const recorder = manager.createRecorder({ onRecord, onCancel: () => cancelled++ });
    recorder.start();
    assert.notOk(fireKeyOn(input, "a").defaultPrevented);
    assert.notOk(fireKey("Process").defaultPrevented);
    assert.notOk(fireKey("a", { isComposing: true }).defaultPrevented);
    assert.ok(recorder.isRecording);
    fireBlur();
    fireBlur();
    fireKey("j");
    assert.notOk(recorder.isRecording);
    assert.strictEqual(cancelled, 1);
    assert.ok(onRecord.notCalled);
    recorder.start();
    fireKey("j");
    assert.deepEqual(onRecord.args, [["J"]]);
  } finally {
    input.remove();
  }
});

QUnit.test("holding an accepted key cannot immediately trigger its new binding", (assert) => {
  const calls: string[] = [];
  const recorder = manager.createRecorder({
    onRecord: (key) => {
      calls.push(key);
      manager.register(key, () => calls.push("command"), { ignoreRepeat: false });
    },
  });
  recorder.start();
  fireKey("j", { code: "KeyJ" });
  assert.ok(fireKey("j", { code: "KeyJ", repeat: true }).defaultPrevented);
  const input = document.createElement("input");
  document.getElementById("qunit-fixture")!.append(input);
  assert.notOk(
    fireKeyOn(input, "j", { code: "KeyJ", repeat: true }).defaultPrevented,
    "Typing stays native if focus moved to a field",
  );
  assert.deepEqual(calls, ["J"]);
  fireKeyUp("j", { code: "KeyJ" });
  fireKey("j", { code: "KeyJ" });
  assert.deepEqual(calls, ["J", "command"]);
});

QUnit.test("an already held key is not a recording and an override cannot steal a recorded repeat", (assert) => {
  const calls: string[] = [];
  const recorder = manager.createRecorder({
    onRecord: (key) => {
      calls.push(key);
      manager.register(key, () => calls.push("override"), { ignoreRepeat: false, overrideNative: true });
    },
  });
  fireKey("x", { code: "KeyX" });
  recorder.start();
  fireKey("x", { code: "KeyX", repeat: true });
  assert.ok(recorder.isRecording, "wait for a fresh press");
  fireKeyUp("x", { code: "KeyX" });
  fireKey("j", { code: "KeyJ" });
  fireKey("j", { code: "KeyJ", repeat: true });
  assert.deepEqual(calls, ["J"]);
  fireKeyUp("j", { code: "KeyJ" });
  fireKey("j", { code: "KeyJ" });
  assert.deepEqual(calls, ["J", "override"]);
});

for (const [key, ctrlKey, expected] of [
  ["F5", false, "F5"],
  ["s", true, "Control+S"],
  ["Backspace", false, ""],
  ["Delete", false, ""],
  ["Backspace", true, "Control+Backspace"],
  ["Escape", true, "Control+Escape"],
] as const) {
  QUnit.test(`${ctrlKey ? "Ctrl+" : ""}${key} ${expected ? "records " + expected : "clears the binding"}`, (assert) => {
    const onRecord = sinon.spy();
    const onCancel = sinon.spy();
    const recorder = manager.createRecorder({ onRecord, onCancel });
    recorder.start();
    fireKey(key, { ctrlKey });
    assert.deepEqual(onRecord.args, [[expected]]);
    assert.ok(onCancel.notCalled);
    assert.notOk(recorder.isRecording);
  });
}

QUnit.test("Modifier-only waits for action key", (assert) => {
  let recorded: string | null = null;

  const recorder = manager.createRecorder({
    onRecord: (hotkey) => {
      recorded = hotkey;
    },
  });

  recorder.start();

  // Press just Control - should not record
  fireKey("Control", { ctrlKey: true });
  assert.strictEqual(recorded, null, "Control alone was not recorded");
  assert.ok(recorder.isRecording, "Still recording after modifier-only press");

  // Now press S with Ctrl - should record
  fireKey("s", { ctrlKey: true });
  assert.strictEqual(recorded, "Control+S");
});

QUnit.test("stop is silent and leaves the next key to the app", (assert) => {
  const onRecord = sinon.spy();
  const onCancel = sinon.spy();
  const command = sinon.spy();
  manager.register("J", command);
  const recorder = manager.createRecorder({ onRecord, onCancel });
  recorder.start();
  recorder.stop();
  fireKey("j");
  assert.ok(command.calledOnce);
  assert.ok(onRecord.notCalled && onCancel.notCalled);
});

QUnit.test("destroy() stops recording and prevents restart", (assert) => {
  const recorder = manager.createRecorder({ onRecord: () => {} });

  recorder.start();
  assert.ok(recorder.isRecording, "Recording before destroy");

  recorder.destroy();
  assert.notOk(recorder.isRecording, "Not recording after destroy");
  assert.ok(recorder.isDestroyed, "Recorder is destroyed");

  recorder.start();
  assert.notOk(recorder.isRecording, "Cannot restart after destroy");
});

QUnit.test("cancel() without an onCancel handler returns the next key to dispatch", (assert) => {
  const action = sinon.spy();
  const record = sinon.spy();
  manager.register("J", action);
  const recorder = manager.createRecorder({ onRecord: record });
  recorder.start();
  assert.ok(recorder.isRecording);
  recorder.cancel();
  fireKey("j");
  assert.ok(action.calledOnce);
  assert.ok(record.notCalled);
  assert.notOk(recorder.isRecording);
});

QUnit.test("onRecord: recorder is stopped before callback runs (resilient to errors)", (assert) => {
  let wasRecordingInCallback: boolean | undefined;
  let callCount = 0;
  const recorder = manager.createRecorder({
    onRecord: () => {
      callCount++;
      wasRecordingInCallback = recorder.isRecording;
    },
  });

  recorder.start();
  fireKey("F5");
  assert.strictEqual(
    wasRecordingInCallback,
    false,
    "Recorder already stopped when onRecord fires (stop-before-callback)",
  );
  assert.strictEqual(callCount, 1, "onRecord called exactly once");

  // Recorder should be restartable after callback completes
  recorder.start();
  assert.ok(recorder.isRecording, "Recorder restartable after callback");
  fireKey("F8");
  assert.strictEqual(callCount, 2, "Second recording captured successfully");
});

QUnit.test("onCancel: recorder is stopped before callback runs (resilient to errors)", (assert) => {
  let wasRecordingInCancel: boolean | undefined;
  let cancelCount = 0;
  const recorder = manager.createRecorder({
    onRecord: () => {},
    onCancel: () => {
      cancelCount++;
      wasRecordingInCancel = recorder.isRecording;
    },
  });

  recorder.start();
  fireKey("Escape");
  assert.strictEqual(
    wasRecordingInCancel,
    false,
    "Recorder already stopped when onCancel fires (stop-before-callback)",
  );
  assert.strictEqual(cancelCount, 1, "onCancel called exactly once");

  // Recorder should be restartable after callback completes
  recorder.start();
  assert.ok(recorder.isRecording, "Recorder restartable after cancel callback");
  recorder.cancel();
  assert.strictEqual(cancelCount, 2, "Second cancel callback invoked successfully");
});

QUnit.test("Escape cancels recording and becomes available to the app on the next press", (assert) => {
  const command = sinon.spy();
  manager.register("Escape", command);
  const onRecord = sinon.spy();
  const onCancel = sinon.spy();
  const recorder = manager.createRecorder({ onRecord, onCancel });
  recorder.start();
  fireKey("Escape");
  assert.notOk(recorder.isRecording);
  assert.ok(onCancel.calledOnce);
  assert.ok(onRecord.notCalled);
  assert.ok(command.notCalled);
  fireKey("Escape");
  assert.ok(command.calledOnce);
});

// ──────────────────────────────────────────────
// Recorder lifecycle
// ──────────────────────────────────────────────

QUnit.test("Direct instantiation throws without INTERNAL_TOKEN", (assert) => {
  assert.throws(
    () => {
      // oxlint-disable-next-line no-new -- assert.throws requires the side effect
      new HotkeyRecorder({ onRecord: () => {} }, {} as never, Symbol());
    },
    /cannot be instantiated directly/i,
    "Direct construction is blocked",
  );
});

QUnit.test("Multi-recorder contention: replacement calls onDetached", (assert) => {
  let recordedA: string | null = null;
  let recordedB: string | null = null;

  const recorderA = manager.createRecorder({
    onRecord: (h) => {
      recordedA = h;
    },
  });
  const recorderB = manager.createRecorder({
    onRecord: (h) => {
      recordedB = h;
    },
  });

  recorderA.start();
  assert.ok(recorderA.isRecording, "A is recording");

  const detached = sinon.stub(recorderA, "onDetached").callsFake(() => {
    assert.notOk(recorderA.isRecording, "the previous session has ended before notification");
  });
  recorderB.start();
  assert.ok(detached.calledOnce);
  assert.notOk(recorderA.isRecording, "A's isRecording is false after B replaces it");
  assert.ok(recorderB.isRecording, "B is recording");

  fireKey("F5");
  assert.strictEqual(recordedA, null, "A did not receive the key");
  assert.strictEqual(recordedB, "F5", "B received the key");
});

QUnit.test("the manager is inactive before a recording is detached during teardown", (assert) => {
  const recorder = manager.createRecorder({ onRecord: () => {} });
  const detached = sinon.stub(recorder, "onDetached").callsFake(() => {
    assert.notOk(manager.isActive());
    assert.throws(() => manager.register("F5", () => {}), /destroyed HotkeyManager/);
    manager.destroy();
  });
  recorder.start();
  assert.ok(recorder.isRecording);
  manager.destroy();
  assert.ok(detached.calledOnce);
  assert.notOk(recorder.isRecording);
  assert.ok(recorder.isDestroyed);
});

QUnit.test("Key state tracks during recording", (assert) => {
  const tracker = manager.getKeyStateTracker();
  const recorder = manager.createRecorder({ onRecord: () => {} });

  recorder.start();
  fireKey("Control", { ctrlKey: true });

  assert.ok(tracker.isKeyHeld("Control"), "Control is tracked during recording");

  recorder.stop();
});

QUnit.test("cancel() is a no-op when not recording", (assert) => {
  let cancelCount = 0;
  const recorder = manager.createRecorder({
    onRecord: () => {},
    onCancel: () => {
      cancelCount++;
    },
  });

  recorder.cancel();
  assert.strictEqual(cancelCount, 0, "cancel() before start() does not invoke onCancel");

  recorder.start();
  recorder.cancel();
  recorder.cancel();
  assert.strictEqual(cancelCount, 1, "Second cancel() after stopping does not invoke onCancel again");
});

QUnit.test("Ignores IME (isComposing / Process), Dead keys, AltGraph, and Windows AltGr", (assert) => {
  manager = createHotkeyManager(Platform.Windows);
  let recorded: string | null = null;
  const recorder = manager.createRecorder({
    onRecord: (hk) => {
      recorded = hk;
    },
  });

  recorder.start();

  fireKey("a", { isComposing: true });
  fireKey("Process");
  fireKey("Dead");
  fireKey("AltGraph");

  // Windows AltGr: hold AltRight then press Ctrl+Alt+@
  fireKey("AltGraph", { code: "AltRight", ctrlKey: true, altKey: true });
  fireKey("@", { code: "KeyQ", ctrlKey: true, altKey: true });

  assert.strictEqual(recorded, null, "None of IME/Dead/AltGraph/AltGr recorded a hotkey");
  assert.ok(recorder.isRecording, "Recorder stays armed waiting for a valid action key");

  // Release AltRight and record a real hotkey
  fireKeyUp("AltGraph", { code: "AltRight" });
  fireKey("k", { ctrlKey: true });
  assert.strictEqual(recorded, "Control+K", "Subsequent normal combo records cleanly");
});

QUnit.test("Ignores empty and Unidentified keys without stopping or clearing", (assert) => {
  let recorded: string | null = null;
  const recorder = manager.createRecorder({
    onRecord: (hk) => {
      recorded = hk;
    },
  });

  recorder.start();
  assert.notOk(fireKey("").defaultPrevented);
  assert.notOk(fireKey("", { ctrlKey: true }).defaultPrevented);
  assert.notOk(fireKey("Unidentified").defaultPrevented);
  assert.notOk(fireKey("Unidentified", { ctrlKey: true, code: "KeyJ" }).defaultPrevented);

  assert.strictEqual(recorded, null, "Empty and Unidentified keys do not record or clear");
  assert.ok(recorder.isRecording, "Recorder stays armed waiting for a valid action key");

  fireKey("s", { ctrlKey: true });
  assert.strictEqual(recorded, "Control+S", "Subsequent valid combo records cleanly");
});

QUnit.test("a direct onKeyDown leaves Escape and text input to their native handlers", (assert) => {
  const onCancel = sinon.spy();
  const onRecord = sinon.spy();
  const recorder = manager.createRecorder({ onRecord, onCancel });
  recorder.start();
  const composing = new KeyboardEvent("keydown", { key: "Process", cancelable: true });
  assert.notOk(recorder.onKeyDown(composing), "composition is not consumed");
  assert.notOk(composing.defaultPrevented);
  assert.ok(recorder.isRecording);
  const escape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
  assert.ok(recorder.onKeyDown(escape));
  assert.notOk(escape.defaultPrevented, "a dialog can still close on Escape");
  assert.ok(onCancel.calledOnce);
  recorder.start();
  const key = new KeyboardEvent("keydown", { key: "k", cancelable: true });
  assert.ok(recorder.onKeyDown(key));
  assert.ok(key.defaultPrevented, "a recorded key is still consumed");
  assert.deepEqual(onRecord.args, [["K"]]);
});
