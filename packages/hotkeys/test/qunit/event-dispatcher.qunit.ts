import type HotkeyManager from "ui5/hotkeys/HotkeyManager";
import { Platform, UnhandledReason } from "ui5/hotkeys/library";
import type { UnhandledContext, KeyboardDispatchGuard } from "ui5/hotkeys/types";
import Log from "sap/base/Log";
import { createHotkeyManager, destroyHotkeyManager, fireKey, fireKeyOn, fireKeyUp } from "./test-helpers";

// Mirrors FOCUS_PATH_FALLBACK_TTL_MS in src/internal/FocusFallbackTracker.ts.
const FOCUS_PATH_FALLBACK_TTL_MS = 1200;

const fixture = document.getElementById("qunit-fixture")!;

let manager: HotkeyManager;

QUnit.module("EventDispatcher & Suspend Guard", {
  beforeEach() {
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

// ──────────────────────────────────────────────
// Suspend guard: basic behavior
// ──────────────────────────────────────────────

QUnit.test("suspension leaves the registered chord and its browser action alone until release", (assert) => {
  const action = sinon.spy();
  manager.register("F5", action);
  const guard = manager.suspendDispatch("test");
  assert.ok(guard.isActive);
  assert.ok(manager.isDispatchSuspended());
  assert.notOk(fireKey("F5").defaultPrevented, "The browser can handle a suspended key");
  assert.ok(action.notCalled);

  guard.release();
  assert.notOk(guard.isActive);
  assert.notOk(manager.isDispatchSuspended());
  assert.ok(fireKey("F5").defaultPrevented, "The registration owns the next key");
  assert.ok(action.calledOnce);
});

QUnit.test("Nested guards require all releases before dispatch resumes", (assert) => {
  let callCount = 0;
  manager.register("F5", () => {
    callCount++;
  });

  const guard1 = manager.suspendDispatch("outer");
  const guard2 = manager.suspendDispatch("inner");

  fireKey("F5");
  assert.strictEqual(callCount, 0, "Blocked by both guards");

  guard1.release();
  assert.ok(manager.isDispatchSuspended(), "Still suspended - guard2 active");

  fireKey("F5");
  assert.strictEqual(callCount, 0, "Still blocked by guard2");

  guard2.release();
  assert.notOk(manager.isDispatchSuspended(), "Dispatch resumes");

  fireKey("F5");
  assert.strictEqual(callCount, 1, "Hotkey fires after both released");
});

QUnit.test("destroy() invalidates all guards", (assert) => {
  const guard1 = manager.suspendDispatch("g1");
  const guard2 = manager.suspendDispatch("g2");

  assert.ok(guard1.isActive && guard2.isActive);
  assert.ok(manager.isDispatchSuspended());
  manager.destroy();
  assert.notOk(manager.isDispatchSuspended());

  assert.notOk(guard1.isActive, "Guard1 invalidated");
  assert.notOk(guard2.isActive, "Guard2 invalidated");
});

QUnit.test("Key state tracks during suspension", (assert) => {
  const tracker = manager.getKeyStateTracker();
  const guard = manager.suspendDispatch("test");

  fireKey("a");
  assert.ok(tracker.isKeyHeld("a"), "Key 'a' tracked during suspension");

  fireKeyUp("a");
  assert.notOk(tracker.isKeyHeld("a"), "Key 'a' released during suspension");

  guard.release();
});

QUnit.test("Suspended → unhandled fires with Suspended reason", (assert) => {
  let unhandledCtx: UnhandledContext | null = null;
  manager.setUnhandledHandler((ctx) => {
    unhandledCtx = ctx;
  });
  manager.register("F5", () => {});

  const guard = manager.suspendDispatch("test");
  fireKey("F5");

  assert.ok(unhandledCtx !== null, "Unhandled callback fired");
  assert.strictEqual(unhandledCtx!.reason, UnhandledReason.Suspended, "Reason is Suspended");
  assert.strictEqual(unhandledCtx!.skippedRegistration, undefined, "No skippedRegistration for Suspended");

  guard.release();
});

QUnit.test("a guard clears a pending prefix even when released without an intervening key", (assert) => {
  const action = sinon.spy();
  manager.register("G I", action);
  fireKey("g");
  const guard = manager.suspendDispatch();
  guard.release();
  fireKey("i");
  assert.ok(action.notCalled);

  const other = manager.suspendDispatch();
  fireKey("g");
  other.release();
  fireKey("i");
  assert.ok(action.notCalled, "A suspended key cannot start a new prefix");

  fireKey("g");
  fireKey("i");
  assert.ok(action.calledOnce);
});

QUnit.test("A key swallowed by a recorder resets a pending sequence", (assert) => {
  let seqFired = false;
  let recorded = "";
  manager.register("G I", () => {
    seqFired = true;
  });
  const recorder = manager.createRecorder({
    onRecord: (hotkey) => {
      recorded = hotkey;
    },
  });

  fireKey("G");
  recorder.start();
  fireKey("X");
  assert.strictEqual(recorded, "X", "The recorder consumed X");
  fireKey("I");

  assert.notOk(seqFired, "G, recorded X, I does not complete G I");
});

QUnit.test("A guard taken by a hotkey callback blocks the sequence step of the same keydown", (assert) => {
  let seqFired = false;
  let hotkeyFired = false;
  let guard: KeyboardDispatchGuard | null = null;
  manager.register("I", () => {
    hotkeyFired = true;
    guard = manager.suspendDispatch("overlay");
  });
  manager.register("G I", () => {
    seqFired = true;
  });

  fireKey("G");
  fireKey("I");

  assert.ok(hotkeyFired, "The hotkey on I ran");
  assert.notOk(seqFired, "The sequence did not complete while the guard is held");
  guard!.release();
});

// ──────────────────────────────────────────────
// Reentrancy
// ──────────────────────────────────────────────

QUnit.test("Reentrancy: suspendDispatch inside callback affects next event", (assert) => {
  let callCount = 0;
  let guard: KeyboardDispatchGuard | null = null;

  manager.register("F5", () => {
    callCount++;
    if (callCount === 1) {
      guard = manager.suspendDispatch("from-callback");
    }
  });

  fireKey("F5");
  assert.strictEqual(callCount, 1, "First F5 fires normally");

  fireKey("F5");
  assert.strictEqual(callCount, 1, "Second F5 is blocked by guard");

  guard!.release();
  fireKey("F5");
  assert.strictEqual(callCount, 2, "Third F5 fires after guard released");
});

// ──────────────────────────────────────────────
// Recording under a dispatch guard
// ──────────────────────────────────────────────

QUnit.test("A dispatch guard still permits recording", (assert) => {
  let recorderFired = false;
  let hotkeyFired = false;

  manager.register("F5", () => {
    hotkeyFired = true;
  });

  const guard = manager.suspendDispatch("test");
  const recorder = manager.createRecorder({
    onRecord: () => {
      recorderFired = true;
    },
  });
  recorder.start();

  fireKey("F5");
  assert.ok(recorderFired, "Recorder received the key");
  assert.notOk(hotkeyFired, "Hotkey did NOT fire");

  recorder.destroy();
  guard.release();
});

// ──────────────────────────────────────────────
// Target-scoped matching via composedPath()
// ──────────────────────────────────────────────

QUnit.test("a static target matches a descendant and leaves a sibling alone", (assert) => {
  const panel = document.createElement("div");
  const child = document.createElement("span");
  const other = document.createElement("div");
  panel.append(child);
  fixture.append(panel, other);
  const action = sinon.spy();
  manager.register("Escape", action, { target: panel });
  fireKeyOn(other, "Escape");
  assert.ok(action.notCalled);
  fireKeyOn(child, "Escape");
  assert.ok(action.calledOnce);
});

QUnit.test("Target-scoped: target priority over document (stopPropagation: true)", (assert) => {
  const target = document.createElement("div");
  fixture.appendChild(target);

  let untargetedFired = false;
  let targetFired = false;

  // Untargeted handler exists, but target-scoped fires first
  manager.register("Escape", () => {
    untargetedFired = true;
  });
  // Target-scoped with stopPropagation: true (default) → blocks untargeted
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target },
  );

  fireKeyOn(target, "Escape");
  assert.ok(targetFired, "Target-scoped callback fired (target has priority)");
  assert.notOk(untargetedFired, "Untargeted callback skipped (target stopPropagation: true)");
});

QUnit.test("Target-scoped: target without stopPropagation + document - both fire", (assert) => {
  const target = document.createElement("div");
  fixture.appendChild(target);

  let untargetedFired = false;
  let targetFired = false;

  manager.register("Escape", () => {
    untargetedFired = true;
  });
  // Target-scoped with stopPropagation: false → allows untargeted to fire too
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target, stopPropagation: false },
  );

  fireKeyOn(target, "Escape");
  assert.ok(targetFired, "Target-scoped callback fired first");
  assert.ok(untargetedFired, "Untargeted callback also fired (target stopPropagation: false)");
});

QUnit.test("Target-scoped: nested targets, innermost wins", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.appendChild(inner);
  fixture.appendChild(outer);

  let outerFired = false;
  let innerFired = false;

  manager.register(
    "Escape",
    () => {
      outerFired = true;
    },
    { target: outer },
  );
  manager.register(
    "Escape",
    () => {
      innerFired = true;
    },
    { target: inner },
  );

  fireKeyOn(inner, "Escape");
  assert.ok(innerFired, "Innermost target callback fired");
  assert.notOk(outerFired, "Outer target callback did NOT fire (innermost wins)");
});

QUnit.test("Target-scoped: nested targets, different keys fire independently", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.appendChild(inner);
  fixture.appendChild(outer);

  let outerFired = false;
  let innerFired = false;

  manager.register(
    "F5",
    () => {
      outerFired = true;
    },
    { target: outer },
  );
  manager.register(
    "Escape",
    () => {
      innerFired = true;
    },
    { target: inner },
  );

  fireKeyOn(inner, "Escape");
  assert.ok(innerFired, "Inner callback fires for Escape");
  assert.notOk(outerFired, "Outer callback does not fire for Escape");

  innerFired = false;
  fireKeyOn(inner, "F5");
  assert.ok(outerFired, "Outer callback fires for F5 (inner is in composedPath)");
});

QUnit.test("Unhandled: target mismatch reason", (assert) => {
  const target = document.createElement("div");
  const other = document.createElement("div");
  fixture.appendChild(target);
  fixture.appendChild(other);

  let unhandledCtx: UnhandledContext | null = null;
  manager.setUnhandledHandler((ctx) => {
    unhandledCtx = ctx;
  });
  manager.register("Escape", () => {}, { target });

  fireKeyOn(other, "Escape");
  assert.ok(unhandledCtx !== null, "Unhandled callback fired");
  assert.strictEqual(unhandledCtx!.reason, UnhandledReason.TargetMismatch, "Reason is TargetMismatch");
});

// ──────────────────────────────────────────────
// Unhandled callback behavior
// ──────────────────────────────────────────────

QUnit.test("Unhandled: synchronous emission (no deferred state)", (assert) => {
  let unhandledCount = 0;
  manager.setUnhandledHandler(() => {
    unhandledCount++;
  });

  fireKey("F5"); // No registration → unhandled
  assert.strictEqual(unhandledCount, 1, "Unhandled fires synchronously");
});

QUnit.test("the unhandled callback skips both the prefix and completion of a sequence", (assert) => {
  const events: string[] = [];
  manager.setUnhandledHandler(({ event }) => events.push(event.key));
  manager.register("G I", () => events.push("inbox"));
  fireKey("g");
  fireKey("i");
  fireKey("j");
  assert.deepEqual(events, ["inbox", "j"]);
});

// ──────────────────────────────────────────────
// Conflict: same key as hotkey and sequence first step
// ──────────────────────────────────────────────

QUnit.test("Same key registered as hotkey AND first step of sequence", (assert) => {
  let hotkeyFired = false;
  let seqFired = false;
  let unhandledCount = 0;

  manager.setUnhandledHandler(() => {
    unhandledCount++;
  });
  manager.register("G", () => {
    hotkeyFired = true;
  });
  manager.register(
    "G I",
    () => {
      seqFired = true;
    },
    { timeout: 500 },
  );

  fireKey("G");
  assert.ok(hotkeyFired, "Hotkey callback fires for G");
  assert.strictEqual(unhandledCount, 0, "Unhandled NOT called (both hotkey and partial sequence consumed)");

  fireKey("I");
  assert.ok(seqFired, "Sequence completes with G → I");
});

// ──────────────────────────────────────────────
// Recording
// ──────────────────────────────────────────────

QUnit.test("Stopping an inactive recorder leaves the active recorder listening", (assert) => {
  const keys: string[] = [];
  const first = manager.createRecorder({ onRecord: (key) => keys.push(key) });
  const second = manager.createRecorder({ onRecord: (key) => keys.push(`second: ${key}`) });

  first.start();
  second.stop();
  fireKey("F5");
  assert.deepEqual(keys, ["F5"]);

  first.start();
  first.stop();
  fireKey("F5");
  assert.deepEqual(keys, ["F5"], "Stopping the owner ends the session");
});

// ──────────────────────────────────────────────
// Nested targets - stopPropagation edge cases
// ──────────────────────────────────────────────

QUnit.test("Nested targets - default remains innermost with stopPropagation: false", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.appendChild(inner);
  fixture.appendChild(outer);

  let outerFired = false;
  let innerFired = false;

  manager.register(
    "Escape",
    () => {
      outerFired = true;
    },
    { target: outer, stopPropagation: false },
  );
  manager.register(
    "Escape",
    () => {
      innerFired = true;
    },
    { target: inner, stopPropagation: false },
  );

  fireKeyOn(inner, "Escape");
  assert.ok(innerFired, "Innermost target callback fired");
  assert.notOk(outerFired, "Outer target callback did NOT fire (no bubbling by default)");
});

// ──────────────────────────────────────────────
// Event context reset - no stale data
// ──────────────────────────────────────────────

QUnit.test("Unhandled reason is fresh per event (no stale skip info)", (assert) => {
  const reasons: string[] = [];
  manager.setUnhandledHandler((ctx) => {
    reasons.push(ctx.reason);
  });

  const target = document.createElement("div");
  const other = document.createElement("div");
  fixture.appendChild(target);
  fixture.appendChild(other);

  // Register target-scoped Escape
  manager.register("Escape", () => {}, { target });

  // Fire from outside target → should be TargetMismatch
  fireKeyOn(other, "Escape");
  assert.strictEqual(reasons[0], UnhandledReason.TargetMismatch, "First event: TargetMismatch");

  // Fire a totally different key with no registration → should be NoMatch, NOT stale TargetMismatch
  fireKey("F9");
  assert.strictEqual(reasons[1], UnhandledReason.NoMatch, "Second event: NoMatch (not stale TargetMismatch)");
});

// ──────────────────────────────────────────────
// Third-party listener interaction
// ──────────────────────────────────────────────

QUnit.test("stopPropagation: true defers to the document unless a binding overrides native handling", (assert) => {
  let docCaptureCount = 0;
  const docListener = () => {
    docCaptureCount++;
  };
  document.addEventListener("keydown", docListener, true);

  manager.register("F5", () => {});
  manager.register("F7", () => {}, { overrideNative: true });

  fireKey("F5");
  assert.strictEqual(docCaptureCount, 1, "The document receives the ordinary chord");
  fireKey("F7");
  assert.strictEqual(docCaptureCount, 1, "Only the override stops the event at window capture");

  document.removeEventListener("keydown", docListener, true);
});

QUnit.test("stopPropagation: false allows both window capture and document listeners", (assert) => {
  let windowCaptureCount = 0;
  let docCaptureCount = 0;
  const winListener = () => {
    windowCaptureCount++;
  };
  const docListener = () => {
    docCaptureCount++;
  };
  window.addEventListener("keydown", winListener, true);
  document.addEventListener("keydown", docListener, true);

  manager.register("F5", () => {}, { stopPropagation: false });

  fireKey("F5");
  assert.strictEqual(windowCaptureCount, 1, "Window capture listener fires (stopPropagation: false)");
  assert.strictEqual(docCaptureCount, 1, "Document capture listener fires (stopPropagation: false)");

  window.removeEventListener("keydown", winListener, true);
  document.removeEventListener("keydown", docListener, true);
});

QUnit.test("stopPropagation does not block sibling window-capture listeners", (assert) => {
  let windowCaptureCount = 0;
  const winListener = () => {
    windowCaptureCount++;
  };
  // Sibling listener on the same target/phase as the dispatcher, added after it.
  window.addEventListener("keydown", winListener, true);

  manager.register("F5", () => {}); // default stopPropagation: true

  fireKey("F5");
  // stopPropagation() blocks descendant targets, not other capture listeners on
  // the same target, so this sibling still fires.
  assert.strictEqual(windowCaptureCount, 1, "Sibling window-capture listener still fires");

  window.removeEventListener("keydown", winListener, true);
});

// ──────────────────────────────────────────────
// Target-scoped: target = document
// ──────────────────────────────────────────────

QUnit.test("Target-scoped: target = document degrades to untargeted registration", (assert) => {
  let fired = false;
  // `document` is a Node but not an Element; an untyped JS consumer can still pass it.
  const documentNode: Node = document;
  manager.register(
    "F5",
    () => {
      fired = true;
    },
    { target: documentNode as Element },
  );

  const info = manager.getRegistrations().find((r) => r.normalizedHotkey === "F5");
  assert.strictEqual(
    info?.hasTarget,
    false,
    "Non-Element target (document) degrades to untargeted (hasTarget === false)",
  );

  fireKey("F5");
  assert.ok(fired, "Registration fires as untargeted after document target degradation");
});

QUnit.test("Callback target: active-scope callback target beats global static target", (assert) => {
  const el = document.createElement("div");
  fixture.appendChild(el);

  const calls: string[] = [];
  manager.register("F5", () => calls.push("global-static"), { target: el });
  manager.register("F5", () => calls.push("active-callback"), { scope: "editor", target: () => el });

  manager.pushScope("editor");
  fireKeyOn(el, "F5");

  assert.deepEqual(calls, ["active-callback"], "Active-scope callback target wins over global static target");
});

QUnit.test("Callback target: inner callback target beats outer static and outer callback targets", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.appendChild(inner);
  fixture.appendChild(outer);

  const calls: string[] = [];
  // Register outer callback and outer static BEFORE inner callback to prove DOM nesting beats registration order.
  manager.register("F5", () => calls.push("outer-callback"), { target: () => outer });
  manager.register("F5", () => calls.push("outer-static"), { target: outer });
  manager.register("F5", () => calls.push("inner-callback"), { target: () => inner });

  fireKeyOn(inner, "F5");

  assert.deepEqual(calls, ["inner-callback"], "Innermost callback target wins over outer targets");
});

QUnit.test("Callback target: detached element does not record TargetMismatch", (assert) => {
  const detached = document.createElement("div");
  const reasons: string[] = [];
  manager.setUnhandledHandler((ctx) => {
    reasons.push(ctx.reason);
  });
  manager.register("F5", () => {}, { target: () => detached });

  fireKey("F5");
  assert.deepEqual(reasons, ["no_match"], "Detached callback target reports no_match instead of target_mismatch");
});

QUnit.test("Linux ignores bare AltGraph and reports the next unclaimed key", (assert) => {
  const unhandled: string[] = [];
  createHotkeyManager(Platform.Linux).setUnhandledHandler(({ event }) => unhandled.push(event.key));
  fireKey("AltGraph");
  fireKey("j");
  assert.deepEqual(unhandled, ["j"]);
});

QUnit.test("FocusFallbackTracker tracks focus inside an open Shadow DOM", (assert) => {
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  const innerBtn = document.createElement("button");
  shadow.appendChild(innerBtn);
  fixture.appendChild(host);

  let fired = false;
  manager.register(
    "Escape",
    () => {
      fired = true;
    },
    { target: innerBtn },
  );

  // Focus inside the shadow tree, then blur to document.body and press Escape on document.body
  innerBtn.focus();
  innerBtn.blur();
  fireKeyOn(document.body, "Escape");

  assert.ok(fired, "Shadow DOM target receives Escape focus fallback");
});

// ──────────────────────────────────────────────
// Scope-based target matching precedence
// ──────────────────────────────────────────────

QUnit.test("Active-scope target takes precedence over global-scope target", (assert) => {
  const outerTarget = document.createElement("div");
  const innerTarget = document.createElement("div");
  outerTarget.appendChild(innerTarget);
  fixture.appendChild(outerTarget);

  let globalFired = false;
  let scopedFired = false;

  // Global-scope target on inner element
  manager.register(
    "Escape",
    () => {
      globalFired = true;
    },
    { target: innerTarget },
  );
  // Active-scope target on outer element - should win due to scope precedence
  manager.register(
    "Escape",
    () => {
      scopedFired = true;
    },
    { target: outerTarget, scope: "testScope" },
  );

  manager.pushScope("testScope");

  fireKeyOn(innerTarget, "Escape");
  assert.ok(scopedFired, "Active-scope target callback fired");
  assert.notOk(globalFired, "Global-scope target callback did NOT fire (active scope wins)");

  manager.popScope("testScope");
});

// ──────────────────────────────────────────────
// stopImmediatePropagation during recording
// ──────────────────────────────────────────────

QUnit.test("Recorder lets capture run and blocks subsequent window bubble listeners", (assert) => {
  let externalListenerCount = 0;
  const externalListener = () => {
    externalListenerCount++;
  };

  let captures = 0;
  const capture = () => captures++;
  window.addEventListener("keydown", capture, true);
  window.addEventListener("keydown", externalListener);

  const recorder = manager.createRecorder({ onRecord: () => {} });
  recorder.start();

  fireKey("F5");

  assert.strictEqual(captures, 1, "Capture handlers got first refusal");
  assert.strictEqual(externalListenerCount, 0, "The later window listener was blocked by stopImmediatePropagation");

  recorder.destroy();
  window.removeEventListener("keydown", externalListener);
  window.removeEventListener("keydown", capture, true);
});

QUnit.test("Starting another recorder warns once", (assert) => {
  const spy = sinon.spy(Log, "warning");

  try {
    const recorderA = manager.createRecorder({ onRecord: () => {} });
    const recorderB = manager.createRecorder({ onRecord: () => {} });

    recorderA.start();
    assert.strictEqual(spy.callCount, 0, "No warning before replacement");

    recorderB.start();
    assert.strictEqual(spy.callCount, 1, "Recorder replacement is reported");

    recorderB.destroy();
    recorderA.destroy();
  } finally {
    spy.restore();
  }
});

// ──────────────────────────────────────────────
// Three-tier target matching (inner + outer + untargeted)
// ──────────────────────────────────────────────

QUnit.test("Three-tier: focus in outer (not inner) → outer fires", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  const input = document.createElement("input");
  const outerButton = document.createElement("button");
  inner.appendChild(input);
  outer.appendChild(inner);
  outer.appendChild(outerButton);
  fixture.appendChild(outer);

  let untargetedFired = false;
  let outerFired = false;
  let innerFired = false;

  manager.register("Escape", () => {
    untargetedFired = true;
  });
  manager.register(
    "Escape",
    () => {
      outerFired = true;
    },
    { target: outer, stopPropagation: true },
  );
  manager.register(
    "Escape",
    () => {
      innerFired = true;
    },
    { target: inner, stopPropagation: true },
  );

  // Fire from sibling inside outer but outside inner
  fireKeyOn(outerButton, "Escape");

  assert.ok(outerFired, "Outer target fired");
  assert.notOk(innerFired, "Inner target did NOT fire (event outside inner)");
  assert.notOk(untargetedFired, "Untargeted did NOT fire (stopPropagation)");
});

// ──────────────────────────────────────────────
// activeElement path ordering (innermost-wins on untargeted dispatch)
// ──────────────────────────────────────────────

QUnit.test("activeElement in inner target wins over outer target on untargeted dispatch", (assert) => {
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  const input = document.createElement("input");
  inner.appendChild(input);
  outer.appendChild(inner);
  fixture.appendChild(outer);

  let innerFired = false;
  let outerFired = false;

  manager.register(
    "Escape",
    () => {
      outerFired = true;
    },
    { target: outer },
  );
  manager.register(
    "Escape",
    () => {
      innerFired = true;
    },
    { target: inner },
  );

  // Focus the input inside the inner target
  input.focus();

  // Dispatch on document - activeElement augmentation must place inner
  // ancestry before outer/root entries to preserve innermost-wins.
  fireKey("Escape");

  assert.ok(innerFired, "Inner target fires (innermost-wins via activeElement augmentation)");
  assert.notOk(outerFired, "Outer target does NOT fire");
});

// ──────────────────────────────────────────────
// Stale-ref + direct merge during rerender
// ──────────────────────────────────────────────

QUnit.test("Stale-ref registration found via id merge when fresh-ref has different key", (assert) => {
  // Simulate rerender: register Escape on the old node, replace the node,
  // register F5 on the new node. Pressing Escape on the new node must
  // still find the stale-ref registration via the id-based index merge.
  const container = document.createElement("div");
  fixture.appendChild(container);

  const oldTarget = document.createElement("div");
  oldTarget.id = "rerenderTarget";
  container.appendChild(oldTarget);

  let escapeFired = false;
  let f5Fired = false;

  // Register Escape on the old target (will become stale after rerender)
  manager.register(
    "Escape",
    () => {
      escapeFired = true;
    },
    { target: oldTarget },
  );

  // Simulate rerender: new node with the same id replaces old node
  const newTarget = document.createElement("div");
  newTarget.id = "rerenderTarget";
  container.replaceChild(newTarget, oldTarget);

  // Register F5 on the new target (direct-match entry exists for newTarget)
  manager.register(
    "F5",
    () => {
      f5Fired = true;
    },
    { target: newTarget },
  );

  // Press Escape on the new target. Without the id merge fix, the direct
  // lookup finds newTarget's F5 registration and early-returns, missing
  // the stale-ref Escape registration entirely.
  fireKeyOn(newTarget, "Escape");

  assert.ok(escapeFired, "Stale-ref Escape registration fires via id merge");
  assert.notOk(f5Fired, "Fresh-ref F5 registration does NOT fire for Escape");
});

// ──────────────────────────────────────────────
// Focus fallback for Escape
// ──────────────────────────────────────────────

let clock: ReturnType<typeof sinon.useFakeTimers>;

QUnit.module("Focus fallback for Escape", {
  beforeEach() {
    clock = sinon.useFakeTimers();
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
    clock.restore();
  },
});

QUnit.test("a control that stops focus events keeps its Escape target ahead of the page root", (assert) => {
  const panel = document.createElement("div");
  const input = document.createElement("input");
  panel.append(input);
  fixture.append(panel);
  const calls: string[] = [];
  manager.register("Escape", () => calls.push("page"), { target: document.body });
  manager.register("Escape", () => calls.push("panel"), { target: panel });
  input.addEventListener("focusin", (event) => event.stopPropagation());
  input.addEventListener("focusout", (event) => event.stopPropagation());
  input.focus();
  clock.tick(FOCUS_PATH_FALLBACK_TTL_MS * 2);
  input.blur();
  clock.tick(FOCUS_PATH_FALLBACK_TTL_MS);
  fireKeyOn(document.body, "Escape");
  fireKeyOn(document.body, "Escape");
  assert.deepEqual(calls, ["panel", "page"]);
});

QUnit.test("Blur-to-body fallback is one-shot for repeated Escape", (assert) => {
  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  fixture.appendChild(target);

  let targetCount = 0;
  let untargetedCount = 0;

  manager.register("Escape", () => {
    untargetedCount++;
  });
  manager.register(
    "Escape",
    () => {
      targetCount++;
    },
    { target, stopPropagation: true },
  );

  input.focus();
  input.blur();

  fireKey("Escape");
  assert.strictEqual(targetCount, 1, "First Escape uses blur fallback target handler");
  assert.strictEqual(untargetedCount, 0, "First Escape does not reach untargeted handler");

  fireKey("Escape");

  assert.strictEqual(targetCount, 1, "First Escape uses blur fallback, second does not");
  assert.strictEqual(untargetedCount, 1, "Second Escape falls back to untargeted handler");
});

QUnit.test("a fresh blur permits one Escape even after a long editing session", (assert) => {
  const input = document.createElement("input");
  fixture.appendChild(input);
  const close = sinon.spy();
  manager.register("Escape", close, { target: input });
  input.focus();
  clock.tick(FOCUS_PATH_FALLBACK_TTL_MS * 2);
  input.blur();
  fireKey("Escape");
  fireKey("Escape");
  assert.ok(close.calledOnce);
  input.focus();
  input.blur();
  fireKey("Escape");
  assert.ok(close.calledTwice, "a new blur is independent");
});

QUnit.test("Focus moves to real non-target element - old target does NOT fire", (assert) => {
  const target = document.createElement("div");
  const input = document.createElement("input");
  const outside = document.createElement("input");
  target.appendChild(input);
  fixture.appendChild(target);
  fixture.appendChild(outside);

  let targetFired = false;
  let untargetedFired = false;

  manager.register("Escape", () => {
    untargetedFired = true;
  });
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target },
  );

  // Focus the input (sets _lastFocusedElement = input)
  input.focus();

  // Focus moves to a REAL element outside the target (not a generic root)
  // _lastFocusedElement updates to 'outside'
  outside.focus();

  // Fire Escape on the outside element - target should NOT match
  fireKeyOn(outside, "Escape");

  assert.notOk(targetFired, "Target-scoped hotkey does NOT fire (focus genuinely moved away)");
  assert.ok(untargetedFired, "Untargeted fallback fires instead");
});

QUnit.test("the previous target yields to the page once the Escape fallback expires", (assert) => {
  const input = document.createElement("input");
  fixture.append(input);
  const calls: string[] = [];
  manager.register("Escape", () => calls.push("page"));
  manager.register("Escape", () => calls.push("field"), { target: input });

  for (const delay of [FOCUS_PATH_FALLBACK_TTL_MS + 1, FOCUS_PATH_FALLBACK_TTL_MS]) {
    input.focus();
    input.blur();
    clock.tick(delay);
    fireKey("Escape");
  }
  assert.deepEqual(calls, ["page", "field"]);
});

QUnit.test("Fallback does NOT activate for non-Escape keys", (assert) => {
  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  fixture.appendChild(target);

  let targetFired = false;
  let untargetedFired = false;

  manager.register("F5", () => {
    untargetedFired = true;
  });
  manager.register(
    "F5",
    () => {
      targetFired = true;
    },
    { target },
  );

  // Same setup as the blur-to-body test, but with F5 instead of Escape
  input.focus();
  input.blur();

  fireKey("F5");

  assert.notOk(targetFired, "Target-scoped hotkey does NOT fire for non-Escape via focus fallback");
  assert.ok(untargetedFired, "Untargeted handler fires for F5");
});

QUnit.test("A detached last-focused element does NOT resurrect its target scope", (assert) => {
  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  fixture.appendChild(target);

  let targetFired = false;
  let untargetedFired = false;

  manager.register("Escape", () => {
    untargetedFired = true;
  });
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target, stopPropagation: true },
  );

  input.focus();

  // Detaching moves document.activeElement to body, but the tracker still holds a
  // live WeakRef to the input - so this is the path that actually sees a
  // disconnected node, and the only thing keeping it out of the resolved path is
  // the isConnected guard.
  target.remove();
  assert.notOk(input.isConnected, "precondition: the last-focused element is detached");

  fireKey("Escape");

  assert.notOk(targetFired, "a registration scoped to the detached target does NOT fire");
  assert.ok(untargetedFired, "the Escape still dispatched, so the miss is the guard and not a dead event");
});

QUnit.test("A disconnected activeElement does NOT augment the event path", (assert) => {
  const target = document.createElement("div");
  const child = document.createElement("div");
  target.appendChild(child);
  // Never appended, so the staged activeElement below is disconnected.

  let targetFired = false;
  let untargetedFired = false;

  manager.register("F5", () => {
    untargetedFired = true;
  });
  manager.register(
    "F5",
    () => {
      targetFired = true;
    },
    { target, stopPropagation: true },
  );

  // The browser never leaves a detached node in document.activeElement, so the
  // state this guard exists for has to be staged. F5 rather than Escape keeps the
  // focus fallback out of it, leaving the activeElement pass as the only augmenter.
  Object.defineProperty(document, "activeElement", { configurable: true, get: () => child });
  try {
    assert.notOk(child.isConnected, "precondition: the staged activeElement is detached");
    fireKey("F5");
  } finally {
    Reflect.deleteProperty(document, "activeElement");
  }

  assert.notOk(targetFired, "a registration scoped to the detached ancestry does NOT fire");
  assert.ok(untargetedFired, "the F5 still dispatched, so the miss is the guard and not a dead event");
});

// ──────────────────────────────────────────────
// Generic root ID API
// ──────────────────────────────────────────────

QUnit.module("Generic root ID API", {
  beforeEach() {
    clock = sinon.useFakeTimers();
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
    clock.restore();
  },
});

QUnit.test("addGenericRootId makes element act as generic root for focus fallback", (assert) => {
  // Create a custom container that acts as a generic root (e.g. a shell container)
  const shell = document.createElement("div");
  shell.id = "myShellRoot";
  fixture.appendChild(shell);

  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  shell.appendChild(target);

  let targetFired = false;
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target },
  );

  // Register the shell as a generic root
  manager.addGenericRootId("myShellRoot");

  // Make shell focusable so shell.focus() actually moves focus there
  shell.tabIndex = -1;

  // Focus input, then blur to the shell (now a generic root)
  input.focus();
  input.blur();
  shell.focus();

  // Fire Escape on the shell - fallback should reconstruct path from last focused element
  fireKeyOn(shell, "Escape");

  assert.ok(targetFired, "Target-scoped hotkey fires because shell is treated as generic root");
});

QUnit.test("removeGenericRootId restores normal behavior for element", (assert) => {
  const container = document.createElement("div");
  container.id = "tempRoot";
  container.tabIndex = 0;
  fixture.appendChild(container);

  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  container.appendChild(target);

  let targetFired = false;
  let untargetedFired = false;

  manager.register("Escape", () => {
    untargetedFired = true;
  });
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target },
  );

  // Register then remove as generic root
  manager.addGenericRootId("tempRoot");
  manager.removeGenericRootId("tempRoot");

  // Focus input then blur to the container (no longer generic root)
  input.focus();
  container.focus();

  // Container is a real element now - fallback should NOT activate
  fireKeyOn(container, "Escape");

  assert.notOk(targetFired, "Target-scoped hotkey does NOT fire after removeGenericRootId");
  assert.ok(untargetedFired, "Untargeted handler fires instead");
});

// ──────────────────────────────────────────────
// targetIdIndex merge dedup
// ──────────────────────────────────────────────

QUnit.test("targetIdIndex: replacing element with same id fires exactly once", (assert) => {
  const original = document.createElement("div");
  original.id = "merge-dedup-test";
  original.tabIndex = 0;
  fixture.appendChild(original);

  let callCount = 0;
  manager.register(
    "F7",
    () => {
      callCount++;
    },
    { target: original },
  );

  // Remove original, insert a new element with the same id
  original.remove();
  const replacement = document.createElement("div");
  replacement.id = "merge-dedup-test";
  replacement.tabIndex = 0;
  fixture.appendChild(replacement);

  // Focus the replacement and fire key - Set dedup prevents double-fire
  replacement.focus();
  fireKeyOn(replacement, "F7");

  assert.strictEqual(callCount, 1, "Fires exactly once despite element replacement with same id");
});

// ──────────────────────────────────────────────
// Shadow DOM target matching
// ──────────────────────────────────────────────

QUnit.module("Shadow DOM target matching", {
  beforeEach() {
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

QUnit.test("activeElement inside shadow DOM matches host-level target", (assert) => {
  // Create a host element with a shadow root containing an input
  const host = document.createElement("div");
  fixture.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });
  const shadowInput = document.createElement("input");
  shadow.appendChild(shadowInput);

  let fired = false;
  manager.register(
    "F5",
    () => {
      fired = true;
    },
    { target: host },
  );

  // The browser retargets document.activeElement to the host, so the shadow
  // node is staged for the ancestry walk to start inside the shadow tree and
  // reach the host through getRootNode().host. F5 rather than Escape keeps the
  // focus fallback out of it, leaving the activeElement pass as the only augmenter.
  Object.defineProperty(document, "activeElement", { configurable: true, get: () => shadowInput });
  try {
    fireKey("F5");
  } finally {
    Reflect.deleteProperty(document, "activeElement");
  }

  assert.ok(fired, "Target-scoped hotkey fires when focus is inside shadow DOM of target host");
});

QUnit.test("nested shadow DOM: target on outer host matches when focus is two shadow roots deep", (assert) => {
  // outer host > shadow root > inner host > shadow root > input
  const outerHost = document.createElement("div");
  fixture.appendChild(outerHost);

  const outerShadow = outerHost.attachShadow({ mode: "open" });
  const innerHost = document.createElement("div");
  outerShadow.appendChild(innerHost);

  const innerShadow = innerHost.attachShadow({ mode: "open" });
  const deepInput = document.createElement("input");
  innerShadow.appendChild(deepInput);

  let fired = false;
  manager.register(
    "F5",
    () => {
      fired = true;
    },
    { target: outerHost },
  );

  // Staged as above: the ancestry walk crosses both shadow boundaries via
  // getRootNode().host before it reaches the outer host.
  Object.defineProperty(document, "activeElement", { configurable: true, get: () => deepInput });
  try {
    fireKey("F5");
  } finally {
    Reflect.deleteProperty(document, "activeElement");
  }

  assert.ok(fired, "Target-scoped hotkey fires when focus is two shadow roots deep inside target host");
});

QUnit.test("shadow DOM: document-level keydown descends into open shadow root activeElement", (assert) => {
  const host = document.createElement("div");
  fixture.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });
  const innerTarget = document.createElement("div");
  const shadowInput = document.createElement("input");
  innerTarget.appendChild(shadowInput);
  shadow.appendChild(innerTarget);

  let fired = false;
  manager.register(
    "F5",
    () => {
      fired = true;
    },
    { target: innerTarget },
  );

  shadowInput.focus();
  assert.strictEqual(document.activeElement, host, "Browser retargets document.activeElement to the shadow host");
  assert.strictEqual(shadow.activeElement, shadowInput, "Inner input is active inside the open shadow root");

  // Synthetic keydown on document carries no shadow path; activeElement augmentation must descend into shadowRoot.
  fireKey("F5");
  assert.ok(fired, "Target-scoped hotkey on inner shadow element fires via shadow activeElement descent");
});

// ──────────────────────────────────────────────
// ActiveElement augmentation (non-Escape)
// ──────────────────────────────────────────────

QUnit.module("ActiveElement path augmentation", {
  beforeEach() {
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

QUnit.test("Non-Escape key: activeElement inside target matches via augmentation (not focus fallback)", (assert) => {
  // Uses F5 (not Escape) to ensure only the activeElement augmentation path
  // is exercised - the focus fallback gates on event.key === "Escape".
  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  fixture.appendChild(target);

  let targetFired = false;
  let untargetedFired = false;

  manager.register("F5", () => {
    untargetedFired = true;
  });
  manager.register(
    "F5",
    () => {
      targetFired = true;
    },
    { target, stopPropagation: true },
  );

  // Focus the input (activeElement = input, inside target)
  input.focus();

  // Dispatch from document - composedPath is [document, window] but
  // activeElement is still the input inside target.
  fireKey("F5");

  assert.ok(targetFired, "Target-scoped F5 fires via activeElement augmentation");
  assert.notOk(untargetedFired, "Untargeted F5 suppressed by stopPropagation");
});

// ──────────────────────────────────────────────
// data-sap-ui-area generic root detection
// ──────────────────────────────────────────────

QUnit.module("UIArea generic root detection", {
  beforeEach() {
    clock = sinon.useFakeTimers();
    manager = createHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
    clock.restore();
  },
});

QUnit.test("Element with data-sap-ui-area is treated as generic root for focus fallback", (assert) => {
  // Simulate a UI5 UIArea root node
  const uiArea = document.createElement("div");
  uiArea.setAttribute("data-sap-ui-area", "");
  uiArea.id = "uiAreaRoot";
  fixture.appendChild(uiArea);

  const target = document.createElement("div");
  const input = document.createElement("input");
  target.appendChild(input);
  uiArea.appendChild(target);

  let targetFired = false;
  manager.register(
    "Escape",
    () => {
      targetFired = true;
    },
    { target },
  );

  // Focus input, then blur - focus bounces to UIArea root
  input.focus();
  input.blur();

  // Fire Escape on the UIArea root - should trigger focus fallback because
  // data-sap-ui-area marks it as a generic root node.
  fireKeyOn(uiArea, "Escape");

  assert.ok(targetFired, "Target-scoped Escape fires via focus fallback when event target is a UIArea root");
});

QUnit.module("Dispatch teardown during application callbacks", { afterEach: destroyHotkeyManager });

QUnit.test("a failing detach callback cannot leave a recorder or guard attached", (assert) => {
  manager = createHotkeyManager();
  const guard = manager.suspendDispatch();
  const recorder = manager.createRecorder({ onRecord: () => {} });
  const detached = sinon.stub(recorder, "onDetached").throws(new Error("intentional detach failure"));
  recorder.start();
  manager.destroy();
  assert.ok(detached.calledOnce);
  assert.notOk(guard.isActive);
  assert.ok(recorder.isDestroyed);
});

for (const destroy of [false, true]) {
  QUnit.test(
    `aborting an async action releases its guard ${destroy ? "after teardown" : "while the app is live"}`,
    async (assert) => {
      manager = createHotkeyManager();
      const controller = new AbortController();
      const { signal } = controller;
      const complete = sinon.spy();
      const request = new Promise<void>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
      let pending: Promise<void> | undefined;
      manager.register("J", () => {
        const guard = manager.suspendDispatch("save");
        pending = request
          .catch((error) => {
            if (error !== signal.reason) throw error;
          })
          .finally(() => guard.release());
        return pending;
      });
      manager.register("K", complete);

      assert.ok(fireKey("j").defaultPrevented);
      assert.ok(manager.isDispatchSuspended());
      assert.notOk(fireKey("k").defaultPrevented);
      assert.ok(complete.notCalled);

      if (destroy) manager.destroy();
      controller.abort();
      await pending;
      assert.notOk(manager.isDispatchSuspended());
      assert.strictEqual(fireKey("k").defaultPrevented, !destroy);
      assert.strictEqual(complete.callCount, destroy ? 0 : 1);
    },
  );
}

QUnit.test("clicking blank document body in standalone mode clears Escape focus fallback", (assert) => {
  manager = createHotkeyManager();
  const input = document.createElement("input");
  fixture.appendChild(input);
  const onEscape = sinon.spy();
  manager.register("Escape", onEscape, { target: input });

  input.focus();
  document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
  input.blur();

  fireKey("Escape");
  assert.ok(onEscape.notCalled, "Escape does not fire on the previous input after clicking blank body");
});
