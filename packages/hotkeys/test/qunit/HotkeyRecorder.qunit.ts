import HotkeyRecorder from "ui5/hotkeys/HotkeyRecorder";
import { Platform } from "ui5/hotkeys/library";
import type HotkeyManager from "ui5/hotkeys/HotkeyManager";
import { createHotkeyManager, destroyHotkeyManager, fireKey } from "./test-helpers";

const recorders: HotkeyRecorder[] = [];
let manager: HotkeyManager;

function createRecorder(options: { onRecord: (hotkey: string) => void; onCancel?: () => void }): HotkeyRecorder {
  const recorder = manager.createRecorder(options);
  recorders.push(recorder);
  return recorder;
}

QUnit.module("HotkeyRecorder", {
  beforeEach() {
    manager = createHotkeyManager();
  },
  afterEach() {
    for (const r of recorders) {
      if (!r.isDestroyed) r.destroy();
    }
    recorders.length = 0;

    destroyHotkeyManager();
  },
});

QUnit.test("Start enables recording", (assert) => {
  const recorder = createRecorder({ onRecord: () => {} });
  assert.notOk(recorder.isRecording, "Not recording initially");

  recorder.start();
  assert.ok(recorder.isRecording, "Recording after start()");

  recorder.stop();
  assert.notOk(recorder.isRecording, "Not recording after stop()");
});

QUnit.test("Records simple key", (assert) => {
  const done = assert.async();

  const recorder = createRecorder({
    onRecord: (hotkey) => {
      assert.strictEqual(hotkey, "F5", "Recorded F5");
      assert.notOk(recorder.isRecording, "Auto-stopped after recording");
      done();
    },
  });

  recorder.start();
  fireKey("F5");
});

QUnit.test("Records modifier combo in canonical form", (assert) => {
  // Assert the exact canonical form: a substring check would also pass for
  // e.g. "Control+Shift+S".
  const done = assert.async();

  const recorder = createRecorder({
    onRecord: (hotkey) => {
      assert.strictEqual(hotkey, "Control+S", "Recorded canonical Ctrl+S without spurious modifiers");
      done();
    },
  });

  recorder.start();
  fireKey("s", { ctrlKey: true });
});

QUnit.test("Escape cancels recording", (assert) => {
  const done = assert.async();
  let recordCalled = false;

  const recorder = createRecorder({
    onRecord: () => {
      recordCalled = true;
    },
    onCancel: () => {
      assert.notOk(recordCalled, "onRecord was not called");
      assert.notOk(recorder.isRecording, "Recording stopped");
      done();
    },
  });

  recorder.start();
  fireKey("Escape");
});

QUnit.test("Backspace clears (records empty string)", (assert) => {
  const done = assert.async();

  const recorder = createRecorder({
    onRecord: (hotkey) => {
      assert.strictEqual(hotkey, "", "Backspace records empty string (clear)");
      done();
    },
  });

  recorder.start();
  fireKey("Backspace");
});

QUnit.test("Delete clears (records empty string)", (assert) => {
  const done = assert.async();

  const recorder = createRecorder({
    onRecord: (hotkey) => {
      assert.strictEqual(hotkey, "", "Delete records empty string (clear)");
      done();
    },
  });

  recorder.start();
  fireKey("Delete");
});

QUnit.test("Modifier-only waits for action key", (assert) => {
  let recorded: string | null = null;

  const recorder = createRecorder({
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
  assert.ok(recorded !== null, "Recorded after action key");
});

QUnit.test("Modifier+Backspace records as hotkey (not clear)", (assert) => {
  const done = assert.async();

  const recorder = createRecorder({
    onRecord: (hotkey) => {
      assert.strictEqual(hotkey, "Control+Backspace", "Modifier+Backspace records as canonical hotkey, not clear");
      done();
    },
  });

  recorder.start();
  fireKey("Backspace", { ctrlKey: true });
});

QUnit.test("stop() is silent (no callbacks)", (assert) => {
  let recordCalled = false;
  let cancelCalled = false;

  const recorder = createRecorder({
    onRecord: () => {
      recordCalled = true;
    },
    onCancel: () => {
      cancelCalled = true;
    },
  });

  recorder.start();
  recorder.stop();

  assert.notOk(recordCalled, "onRecord not called on stop");
  assert.notOk(cancelCalled, "onCancel not called on stop");
  assert.notOk(recorder.isRecording, "Not recording after stop");
});

// ──────────────────────────────────────────────
// destroy() and edge cases (C10)
// ──────────────────────────────────────────────

QUnit.test("destroy() stops recording and prevents restart", (assert) => {
  const recorder = createRecorder({ onRecord: () => {} });

  recorder.start();
  assert.ok(recorder.isRecording, "Recording before destroy");

  recorder.destroy();
  assert.notOk(recorder.isRecording, "Not recording after destroy");
  assert.ok(recorder.isDestroyed, "Recorder is destroyed");

  recorder.start();
  assert.notOk(recorder.isRecording, "Cannot restart after destroy");
});

QUnit.test("cancel() without onCancel callback does not throw", (assert) => {
  const recorder = createRecorder({
    onRecord: () => {},
    // No onCancel provided
  });

  recorder.start();
  recorder.cancel(); // Should not throw
  assert.notOk(recorder.isRecording, "Not recording after cancel");
});

QUnit.test("onRecord: recorder is stopped before callback runs (resilient to errors)", (assert) => {
  let wasRecordingInCallback: boolean | undefined;
  let callCount = 0;
  const recorder = createRecorder({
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
  fireKey("F6");
  assert.strictEqual(callCount, 2, "Second recording captured successfully");
});

QUnit.test("onCancel: recorder is stopped before callback runs (resilient to errors)", (assert) => {
  let wasRecordingInCancel: boolean | undefined;
  let cancelCount = 0;
  const recorder = createRecorder({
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

QUnit.test("Recorder blocks HotkeyManager hotkeys while recording", (assert) => {
  let managerCallCount = 0;
  let cancelCallCount = 0;

  const handle = manager.register("Escape", () => {
    managerCallCount++;
  });

  const recorder = createRecorder({
    onRecord: () => {
      assert.ok(false, "Escape should cancel recording, not record a hotkey");
    },
    onCancel: () => {
      cancelCallCount++;
    },
  });

  recorder.start();
  fireKey("Escape");

  assert.strictEqual(cancelCallCount, 1, "Recorder received Escape and cancelled");
  assert.strictEqual(managerCallCount, 0, "HotkeyManager did not handle Escape during recording");

  handle.unregister();
});

// ──────────────────────────────────────────────
// Interceptor & lifecycle tests
// ──────────────────────────────────────────────

QUnit.test("Direct instantiation throws without INTERNAL_TOKEN", (assert) => {
  assert.throws(
    () => {
      // oxlint-disable-next-line no-new -- assert.throws requires the side effect
      new HotkeyRecorder({ onRecord: () => {} } as never, {} as never, Symbol() as never);
    },
    /cannot be instantiated directly/i,
    "Direct construction is blocked",
  );
});

QUnit.test("Multi-recorder contention: replacement calls onDetached", (assert) => {
  let recordedA: string | null = null;
  let recordedB: string | null = null;

  const recorderA = createRecorder({
    onRecord: (h) => {
      recordedA = h;
    },
  });
  const recorderB = createRecorder({
    onRecord: (h) => {
      recordedB = h;
    },
  });

  recorderA.start();
  assert.ok(recorderA.isRecording, "A is recording");

  // Starting B replaces A's interceptor
  recorderB.start();
  assert.notOk(recorderA.isRecording, "A's isRecording is false after B replaces it");
  assert.ok(recorderB.isRecording, "B is recording");

  fireKey("F5");
  assert.strictEqual(recordedA, null, "A did not receive the key");
  assert.strictEqual(recordedB, "F5", "B received the key");
});

QUnit.test("Destroy-while-recording marks recorder as destroyed", (assert) => {
  const recorder = createRecorder({ onRecord: () => {} });
  recorder.start();
  assert.ok(recorder.isRecording, "Recording before manager destroy");

  manager.destroy();
  assert.notOk(recorder.isRecording, "isRecording is false after manager destroy");
  assert.ok(recorder.isDestroyed, "isDestroyed is true after manager destroy");

  // stop() on a destroyed recorder must not throw.
  recorder.stop();
});

QUnit.test("Key state tracks during recording", (assert) => {
  const tracker = manager.getKeyStateTracker();
  const recorder = createRecorder({ onRecord: () => {} });

  recorder.start();
  fireKey("Control", { ctrlKey: true });

  // Key state tracking runs before interceptor in the pipeline
  assert.ok(tracker.isKeyHeld("Control"), "Control is tracked during recording");

  recorder.stop();
});

QUnit.test("cancel() is a no-op when not recording", (assert) => {
  let cancelCount = 0;
  const recorder = createRecorder({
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

QUnit.test("Modified Escape records instead of cancelling", (assert) => {
  let recorded: string | null = null;
  let cancelled = false;
  const recorder = createRecorder({
    onRecord: (hk) => {
      recorded = hk;
    },
    onCancel: () => {
      cancelled = true;
    },
  });

  recorder.start();
  fireKey("Escape", { ctrlKey: true });

  assert.notOk(cancelled, "Ctrl+Escape does not cancel recording");
  assert.strictEqual(recorded, "Control+Escape", "Ctrl+Escape is recorded");
});

QUnit.test("Ignores IME (isComposing / Process), Dead keys, AltGraph, and Windows AltGr", (assert) => {
  destroyHotkeyManager();
  manager = createHotkeyManager(Platform.Windows);
  let recorded: string | null = null;
  const recorder = createRecorder({
    onRecord: (hk) => {
      recorded = hk;
    },
  });

  recorder.start();

  // IME composing, Process, Dead, and AltGraph should all be ignored
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "a", isComposing: true, bubbles: true, cancelable: true }),
  );
  fireKey("Process");
  fireKey("Dead");
  fireKey("AltGraph");

  // Windows AltGr: hold AltRight then press Ctrl+Alt+@
  fireKey("AltGraph", { code: "AltRight", ctrlKey: true, altKey: true });
  fireKey("@", { code: "KeyQ", ctrlKey: true, altKey: true });

  assert.strictEqual(recorded, null, "None of IME/Dead/AltGraph/AltGr recorded a hotkey");
  assert.ok(recorder.isRecording, "Recorder stays armed waiting for a valid action key");

  // Release AltRight and record a real hotkey
  document.dispatchEvent(new KeyboardEvent("keyup", { key: "AltGraph", code: "AltRight", bubbles: true }));
  fireKey("k", { ctrlKey: true });
  assert.strictEqual(recorded, "Control+K", "Subsequent normal combo records cleanly");
});

QUnit.test("Ignores empty and Unidentified keys without stopping or clearing", (assert) => {
  let recorded: string | null = null;
  const recorder = createRecorder({
    onRecord: (hk) => {
      recorded = hk;
    },
  });

  recorder.start();
  fireKey("");
  fireKey("", { ctrlKey: true });
  fireKey("Unidentified");
  fireKey("Unidentified", { ctrlKey: true });

  assert.strictEqual(recorded, null, "Empty and Unidentified keys do not record or clear");
  assert.ok(recorder.isRecording, "Recorder stays armed waiting for a valid action key");

  fireKey("s", { ctrlKey: true });
  assert.strictEqual(recorded, "Control+S", "Subsequent valid combo records cleanly");
});
