import { ConflictBehavior } from "ui5/hotkeys/library";
import type { CanonicalModifier } from "ui5/hotkeys/types";
import { createHotkeyManager, destroyHotkeyManager, fireKey, fireKeyOn } from "./test-helpers";
import { stubPopupOpen } from "./popup-helpers";

const fixture = document.getElementById("qunit-fixture")!;
let clock: { tick: (ms: number) => number; restore: () => void };
const sandbox = sinon.createSandbox();

QUnit.module("SequenceManager (via HotkeyManager)", {
  beforeEach() {
    destroyHotkeyManager();
    clock = sinon.useFakeTimers();
  },
  afterEach() {
    sandbox.restore();
    clock.restore();
    destroyHotkeyManager();
  },
});

QUnit.test("a sequence expires between steps and can start again", (assert) => {
  const action = sinon.spy();
  createHotkeyManager().register("G E", action, { timeout: 100 });

  fireKey("g");
  clock.tick(100);
  fireKey("e");
  assert.ok(action.notCalled);
  fireKey("g");
  clock.tick(50);
  fireKey("e");
  assert.ok(action.calledOnce);
});

QUnit.test("Modifier sequences work", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("Ctrl+K Ctrl+S", () => {
    called = true;
  });

  fireKey("k", { ctrlKey: true });
  clock.tick(50);
  fireKey("s", { ctrlKey: true });

  assert.ok(called, "Ctrl+K Ctrl+S sequence fired");
});

QUnit.test("a mismatching step can begin a different sequence", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  manager.register("G E", () => calls.push("editor"));
  manager.register("X E", () => calls.push("export"));
  fireKey("g");
  fireKey("x");
  fireKey("e");
  fireKey("g");
  fireKey("e");
  assert.deepEqual(calls, ["export", "editor"]);
});

QUnit.test("Overlapping sequences: G E vs G G", (assert) => {
  const manager = createHotkeyManager();
  let geCalled = false;
  let ggCalled = false;

  manager.register("G E", () => {
    geCalled = true;
  });
  manager.register("G G", () => {
    ggCalled = true;
  });

  fireKey("g");
  clock.tick(50);
  fireKey("g");

  assert.ok(ggCalled, "G G sequence fired");
  assert.notOk(geCalled, "G E sequence did not fire");
});

QUnit.test("Repeated keydown does not advance duplicate-key sequence", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G G", () => {
    called = true;
  });

  fireKey("g");
  clock.tick(20);
  fireKey("g", { repeat: true });

  assert.notOk(called, "Repeated keydown from a held key does not complete sequence");

  fireKey("g");
  assert.ok(called, "A new non-repeat keydown completes sequence");
});

QUnit.test("Scope filtering", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { scope: "editor" },
  );

  fireKey("g");
  clock.tick(50);
  fireKey("e");
  assert.notOk(called, "Sequence did not fire in wrong scope");

  manager.pushScope("editor");
  fireKey("g");
  clock.tick(50);
  fireKey("e");
  assert.ok(called, "Sequence fires in correct scope");
});

QUnit.test("a disabled sequence cannot start until it is enabled", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  const pending = sinon.spy();
  const handle = manager.register("G E", action, { enabled: false, onPending: pending });
  fireKey("g");
  fireKey("e");
  assert.ok(pending.notCalled);
  assert.ok(action.notCalled);

  handle.setOptions({ enabled: true });
  fireKey("g");
  fireKey("e");
  assert.ok(pending.calledOnce);
  assert.ok(action.calledOnce);

  handle.setOptions({ enabled: false });
  fireKey("g");
  fireKey("e");
  assert.ok(pending.calledOnce);
  assert.ok(action.calledOnce);
});

QUnit.test("unregistering a pending sequence does not pass its prefix to a replacement", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  const first = manager.register("G E", () => calls.push("old"));
  fireKey("g");
  first.unregister();
  assert.notOk(first.isActive);
  manager.register("G E", () => calls.push("new"));
  fireKey("e");
  fireKey("g");
  fireKey("e");
  assert.deepEqual(calls, ["new"]);
});

QUnit.test("getRegistrations filtered for sequences returns active registrations", (assert) => {
  const manager = createHotkeyManager();

  assert.strictEqual(manager.getRegistrations().filter((r) => r.sequence !== null).length, 0, "Empty initially");

  const h1 = manager.register("G E", () => {});
  const h2 = manager.register("G G", () => {});

  assert.strictEqual(
    manager.getRegistrations().filter((r) => r.sequence !== null).length,
    2,
    "Two registrations after adding",
  );

  h1.unregister();
  assert.strictEqual(
    manager.getRegistrations().filter((r) => r.sequence !== null).length,
    1,
    "One registration after unregister",
  );

  h2.unregister();
  assert.strictEqual(
    manager.getRegistrations().filter((r) => r.sequence !== null).length,
    0,
    "Empty after all unregistered",
  );
});

QUnit.test("active scope wins equal completions and global sequences remain reachable", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  manager.register("G I", () => calls.push("global"));
  const local = manager.register("G I", () => calls.push("editor"), { scope: "editor" });
  manager.register("G S", () => calls.push("settings"));
  manager.pushScope("editor");
  fireKey("g");
  fireKey("i");
  fireKey("g");
  fireKey("s");
  local.unregister();
  fireKey("g");
  fireKey("i");
  assert.deepEqual(calls, ["editor", "settings", "global"]);
});

QUnit.test("unregister, completion, suspension and destroy cancel their own pending timers", (assert) => {
  const manager = createHotkeyManager();
  const schedule = sandbox.spy(window, "setTimeout");
  const clear = sandbox.spy(window, "clearTimeout");
  const complete = sinon.spy();
  const first = manager.register("G I", () => {}, { timeout: 500 });
  manager.register("G S", complete, { timeout: 800 });

  fireKey("g");
  const inbox = schedule.getCalls().find(({ args }) => args[1] === 500)?.returnValue;
  const settings = schedule.getCalls().find(({ args }) => args[1] === 800)?.returnValue;
  assert.ok(inbox && settings, "each pending path has a timer");
  first.unregister();
  assert.ok(clear.calledWith(inbox));
  assert.notOk(clear.calledWith(settings));
  fireKey("s");
  assert.ok(complete.calledOnce, "removal preserved the sibling");
  assert.ok(clear.calledWith(settings));

  fireKey("g");
  const beforeSuspend = schedule.lastCall.returnValue;
  manager.setActive(false);
  assert.ok(clear.calledWith(beforeSuspend));
  manager.setActive(true);
  fireKey("g");
  const beforeDestroy = schedule.lastCall.returnValue;
  manager.destroy();
  assert.ok(clear.calledWith(beforeDestroy));
});

QUnit.test("changing a scope in either direction discards a global prefix", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  manager.register("G I", action);
  fireKey("g");
  const editor = manager.pushScope("editor");
  fireKey("i");
  fireKey("g");
  editor.release();
  fireKey("i");
  manager.pushScope("editor");
  fireKey("g");
  manager.resetToGlobalScope();
  fireKey("i");
  assert.ok(action.notCalled);
  fireKey("g");
  fireKey("i");
  assert.ok(action.calledOnce);
});

QUnit.test("getRegistrations normalizes each step in normalizedHotkey for sequences", (assert) => {
  const manager = createHotkeyManager();

  manager.register("ctrl+k ctrl+s", () => {});
  manager.register("g e", () => {});

  const seqs = manager.getRegistrations().filter((r) => r.sequence !== null);
  assert.strictEqual(seqs[0]?.normalizedHotkey, "Control+K Control+S", "Modifier sequence steps are normalized");
  assert.strictEqual(seqs[1]?.normalizedHotkey, "G E", "Letter sequence steps are normalized");
});

QUnit.test("a three-step sequence reports each continuation without exposing its steps", (assert) => {
  const calls: string[] = [];
  createHotkeyManager().register("G E X", () => calls.push("complete"), {
    onPending: ({ sequence, completedSteps, totalSteps, nextKey }) => {
      calls.push(`${sequence.join(" ")} ${completedSteps}/${totalSteps} → ${nextKey}`);
      (sequence as string[])[2] = "H";
    },
  });
  fireKey("g");
  fireKey("e");
  fireKey("x");
  assert.deepEqual(calls, ["G E X 1/3 → E", "G E X 2/3 → X", "complete"]);
});

QUnit.test("a throwing progress callback still allows completion and other sequences", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  manager.register("G E", () => calls.push("editor"), {
    onPending: () => {
      calls.push("pending");
      throw new Error("Cannot display hint");
    },
  });
  manager.register("H I", () => calls.push("inbox"));
  for (const key of ["g", "e", "h", "i"]) fireKey(key);
  assert.deepEqual(calls, ["pending", "editor", "inbox"]);
});

QUnit.test("input policy applies to the first step, including after a live update", (assert) => {
  const input = document.createElement("input");
  fixture.append(input);
  const action = sinon.spy();
  const pending = sinon.spy();
  const handle = createHotkeyManager().register("G E", action, { onPending: pending });
  fireKeyOn(input, "g");
  fireKey("e");
  assert.ok(pending.notCalled);
  assert.ok(action.notCalled);

  handle.setOptions({ ignoreInputs: false });
  fireKeyOn(input, "g");
  fireKeyOn(input, "e");
  assert.ok(pending.calledOnce);
  assert.ok(action.calledOnce);
});

QUnit.test("ignoreInputs: false allows sequences in input elements", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { ignoreInputs: false },
  );

  fireKeyOn(input, "g");
  clock.tick(50);
  fireKeyOn(input, "e");
  assert.ok(called, "Plain-key sequence G E fired inside input with ignoreInputs: false");
});

QUnit.test("moving to an input for the last step discards the pending sequence", (assert) => {
  const input = document.createElement("input");
  fixture.append(input);
  const action = sinon.spy();
  createHotkeyManager().register("G E", action);
  fireKey("g");
  fireKeyOn(input, "e");
  fireKey("e");
  assert.ok(action.notCalled, "Leaving the field does not revive progress");
  fireKey("g");
  fireKey("e");
  assert.ok(action.calledOnce);
});

// ──────────────────────────────────────────────
// Validation
// ──────────────────────────────────────────────

QUnit.test("Single-key string is a hotkey, not a sequence", (assert) => {
  const manager = createHotkeyManager();
  const handle = manager.register("G", () => {});
  assert.strictEqual(handle.sequence, null, "Single key registers as hotkey, not sequence");
  handle.unregister();
});

QUnit.test("Empty hotkey string throws", (assert) => {
  const manager = createHotkeyManager();
  assert.throws(() => manager.register("", () => {}), /must not be empty/, "Throws for empty hotkey string");
});

QUnit.test("register throws for invalid timeout values", (assert) => {
  const manager = createHotkeyManager();

  assert.throws(
    () => manager.register("G E", () => {}, { timeout: 0 }),
    /Invalid sequence timeout/,
    "Timeout 0 is rejected",
  );
  assert.throws(
    () => manager.register("G E", () => {}, { timeout: Number.NaN }),
    /Invalid sequence timeout/,
    "NaN timeout is rejected",
  );
});

QUnit.test("register sequence throws for empty scope", (assert) => {
  const manager = createHotkeyManager();

  assert.throws(() => manager.register("G E", () => {}, { scope: "" }), /non-empty string/, "Empty scope is rejected");
});

QUnit.test("3-key sequence completes", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G E X", () => {
    called = true;
  });

  fireKey("g");
  clock.tick(50);
  fireKey("e");
  clock.tick(50);
  fireKey("x");

  assert.ok(called, "3-key sequence completed");
});

QUnit.test("Callback error does not crash", (assert) => {
  const manager = createHotkeyManager();

  manager.register("G E", () => {
    throw new Error("Intentional test error");
  });

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  let secondCalled = false;
  manager.register("H I", () => {
    secondCalled = true;
  });

  fireKey("h");
  clock.tick(50);
  fireKey("i");

  assert.ok(secondCalled, "Manager still operational after callback error");
});

// ──────────────────────────────────────────────
// preventDefault / stopPropagation
// ──────────────────────────────────────────────

QUnit.test("preventDefault: false does not prevent default on final key", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { preventDefault: false },
  );

  fireKey("g");
  clock.tick(50);
  const event = fireKey("e");
  assert.ok(called, "Sequence completed on final key");
  assert.notOk(event.defaultPrevented, "Default not prevented on final key");
});

QUnit.test("the final callback sees the configured propagation and default flags", (assert) => {
  const manager = createHotkeyManager();
  const flags: boolean[] = [];
  manager.register("G E", (event) => flags.push(event.cancelBubble, event.defaultPrevented), {
    stopPropagation: false,
  });
  assert.notOk(fireKey("g").defaultPrevented, "a prefix stays available");
  fireKey("e");
  assert.deepEqual(flags, [false, true]);
});

// ──────────────────────────────────────────────
// setOptions
// ──────────────────────────────────────────────

QUnit.test("leaving and reentering the same scope requires a fresh prefix", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  manager.register("G E", action, { scope: "editor" });
  manager.pushScope("editor");
  fireKey("g");
  manager.popScope("editor");
  manager.pushScope("editor");
  fireKey("e");
  assert.ok(action.notCalled);
  fireKey("g");
  fireKey("e");
  assert.ok(action.calledOnce);
});

QUnit.test("setOptions: throws on unregistered handle", (assert) => {
  const manager = createHotkeyManager();
  const handle = manager.register("G E", () => {});
  handle.unregister();

  assert.throws(() => handle.setOptions({ enabled: false }), /unregistered/, "Throws on setOptions after unregister");
});

QUnit.test("setOptions: throws on scope change", (assert) => {
  const manager = createHotkeyManager();
  const handle = manager.register("G E", () => {});

  assert.throws(
    // @ts-expect-error Testing runtime guard for disallowed option
    () => handle.setOptions({ scope: "other" }),
    /Cannot change scope/,
    "Throws when trying to change scope",
  );
});

QUnit.test("setOptions: timeout validation rejects invalid values", (assert) => {
  const manager = createHotkeyManager();
  const handle = manager.register("G E", () => {});

  assert.throws(() => handle.setOptions({ timeout: 0 }), /Invalid sequence timeout/, "Timeout 0 is rejected");
});

QUnit.test("setOptions: update preventDefault", (assert) => {
  const manager = createHotkeyManager();
  let called = false;
  const handle = manager.register("G E", () => {
    called = true;
  });

  handle.setOptions({ preventDefault: false });

  fireKey("g");
  clock.tick(50);
  const event = fireKey("e");
  assert.ok(called, "Sequence completed on final key");
  assert.notOk(event.defaultPrevented, "Default not prevented on final key after setOptions");
});

QUnit.test("setOptions: passing onPending: null clears previous callback", (assert) => {
  const manager = createHotkeyManager();
  let pendingCount = 0;
  const handle = manager.register("G E", () => {}, {
    onPending: () => {
      pendingCount++;
    },
  });

  fireKey("g");
  assert.strictEqual(pendingCount, 1, "Initial onPending fires on intermediate step");
  clock.tick(1500);

  handle.setOptions({ onPending: null });
  fireKey("g");
  assert.strictEqual(pendingCount, 1, "Cleared onPending no longer fires after setOptions({ onPending: null })");
});

QUnit.test("setOptions changes propagation on the completing key", (assert) => {
  const manager = createHotkeyManager();
  const stopped: boolean[] = [];
  const handle = manager.register("G E", (event) => stopped.push(event.cancelBubble));
  fireKey("g");
  fireKey("e");
  fireKey("g");
  handle.setOptions({ stopPropagation: false });
  fireKey("e");
  assert.deepEqual(stopped, [true, false], "a propagation update keeps the pending prefix");
});

QUnit.test("setOptions: update onPending", (assert) => {
  const manager = createHotkeyManager();
  const pendingCalls: { completedSteps: number; nextKey: string }[] = [];

  const handle = manager.register("G E X", () => {});
  handle.setOptions({
    onPending: (info) => {
      pendingCalls.push({ completedSteps: info.completedSteps, nextKey: info.nextKey });
    },
  });

  fireKey("g");
  clock.tick(0);

  assert.strictEqual(pendingCalls.length, 1, "Pending callback fires after setOptions installs it");
  assert.strictEqual(pendingCalls[0]!.completedSteps, 1, "1 step completed");
  assert.strictEqual(pendingCalls[0]!.nextKey, "E", "Next key is E");
});

// ──────────────────────────────────────────────
// ignoreInputs: "auto" (default)
// ──────────────────────────────────────────────

QUnit.test("ignoreInputs: auto allows Ctrl sequence in input", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  manager.register("Ctrl+K Ctrl+S", () => {
    called = true;
  });

  fireKeyOn(input, "k", { ctrlKey: true });
  clock.tick(50);
  fireKeyOn(input, "s", { ctrlKey: true });
  assert.ok(called, "Ctrl sequence allowed in input with auto");
});

QUnit.test("getRegistrations and getRegistrationsForScope report every field of a sequence", (assert) => {
  const manager = createHotkeyManager();
  const hotkeyHandle = manager.register("Escape", () => {}, { scope: "main" });
  const handle = manager.register(" g   i ", () => {}, {
    scope: "main",
    description: "Go to Inbox",
    timeout: 500,
    enabled: () => false,
    ignoreInputs: true,
    preventDefault: false,
    stopPropagation: false,
    suppressInPopups: false,
    ignoreRepeat: false,
    conflictBehavior: ConflictBehavior.Error,
    target: fixture,
  });

  assert.strictEqual(handle.hotkey, " g   i ", "handle.hotkey is the string as registered");
  assert.deepEqual(handle.sequence, ["g", "i"], "handle.sequence is the split steps");
  assert.strictEqual(handle.scope, "main", "handle.scope");
  assert.strictEqual(handle.description, "Go to Inbox", "handle.description");

  const expected = {
    id: handle.id,
    overrideNative: false,
    hotkey: "g i",
    normalizedHotkey: "G I",
    scope: "main",
    description: "Go to Inbox",
    enabled: false,
    preventDefault: false,
    stopPropagation: false,
    ignoreInputs: true,
    ignoreRepeat: true,
    suppressInPopups: false,
    conflictBehavior: ConflictBehavior.Warn,
    hasTarget: false,
    sequence: ["g", "i"],
    timeout: 500,
  };
  const all = manager.getRegistrations();
  assert.deepEqual(
    all.map((r) => r.id),
    [hotkeyHandle.id, handle.id],
    "getRegistrations lists hotkeys before sequences",
  );
  assert.deepEqual(all[1], expected, "getRegistrations reports the sequence");
  const scoped = manager.getRegistrationsForScope("main");
  assert.deepEqual(
    scoped.map((r) => r.id),
    [hotkeyHandle.id, handle.id],
    "getRegistrationsForScope lists hotkeys before sequences",
  );
  assert.deepEqual(scoped[1], expected, "getRegistrationsForScope reports the sequence");
});

QUnit.test("getRegistrationsForScope lists the sequences of a scope that holds no single-key hotkey", (assert) => {
  const manager = createHotkeyManager();
  manager.register("Escape", () => {}, { scope: "other" });
  const handle = manager.register("g i", () => {}, { scope: "inbox" });

  assert.deepEqual(
    manager.getRegistrationsForScope("inbox").map((r) => r.id),
    [handle.id],
    "the sequence is listed",
  );
});

QUnit.test("setOptions updates every updatable sequence option", (assert) => {
  const manager = createHotkeyManager();
  const pending: number[] = [];
  const handle = manager.register("G I", () => {});

  handle.setOptions({
    description: "Updated",
    timeout: 250,
    enabled: false,
    ignoreInputs: true,
    preventDefault: false,
    stopPropagation: false,
    suppressInPopups: false,
    onPending: (info) => pending.push(info.completedSteps),
  });

  const [info] = manager.getRegistrations();
  assert.strictEqual(info!.description, "Updated", "description");
  assert.strictEqual(info!.timeout, 250, "timeout");
  assert.strictEqual(info!.enabled, false, "enabled");
  assert.strictEqual(info!.ignoreInputs, true, "ignoreInputs");
  assert.strictEqual(info!.preventDefault, false, "preventDefault");
  assert.strictEqual(info!.stopPropagation, false, "stopPropagation");
  assert.strictEqual(info!.suppressInPopups, false, "suppressInPopups");
  assert.strictEqual(handle.description, "Updated", "handle.description");

  handle.setOptions({ enabled: true });
  fireKey("g");
  assert.deepEqual(pending, [1], "onPending fires after the first step");
});

// ──────────────────────────────────────────────
// Handle introspection
// ──────────────────────────────────────────────

QUnit.test("Handle exposes sequence, scope, and description", (assert) => {
  const manager = createHotkeyManager();

  const handle = manager.register("G I", () => {}, {
    scope: "main",
    description: "Go to Inbox",
  });

  assert.deepEqual(handle.sequence, ["G", "I"], "sequence property returns original keys");
  assert.strictEqual(handle.scope, "main", "scope property returns scope");
  assert.strictEqual(handle.description, "Go to Inbox", "description property returns description");

  // Description updates via setOptions should be reflected
  handle.setOptions({ description: "Navigate to Inbox" });
  assert.strictEqual(handle.description, "Navigate to Inbox", "description reflects setOptions update");

  const snapshot = handle.sequence!;
  (snapshot as string[])[0] = "X";
  assert.deepEqual(handle.sequence, ["G", "I"], "Mutating sequence snapshot does not mutate registration");
});

// ──────────────────────────────────────────────
// enabled() callback error handling
// ──────────────────────────────────────────────

QUnit.test("a failed predicate on the first step cannot start a sequence", (assert) => {
  const action = sinon.spy();
  const pending = sinon.spy();
  const enabled = sinon.stub().throws("unavailable");
  createHotkeyManager().register("G E", action, { enabled, onPending: pending });
  fireKey("g");
  assert.ok(enabled.calledOnce);
  assert.ok(pending.notCalled);
  enabled.returns(true);
  fireKey("e");
  assert.ok(action.notCalled);
  fireKey("g");
  fireKey("e");
  assert.ok(action.calledOnce);
});

QUnit.test("a popup blocks new prefixes by default and a live opt-out permits them", (assert) => {
  const action = sinon.spy();
  const pending = sinon.spy();
  const handle = createHotkeyManager().register("G I", action, { onPending: pending });
  stubPopupOpen(sandbox, true);
  fireKey("g");
  fireKey("i");
  assert.ok(pending.notCalled);
  assert.ok(action.notCalled);
  handle.setOptions({ suppressInPopups: false });
  fireKey("g");
  fireKey("i");
  assert.ok(pending.calledOnce);
  assert.ok(action.calledOnce);
});

QUnit.test("a popup opening between steps cancels only the protected sequence", (assert) => {
  const manager = createHotkeyManager();
  const popup = stubPopupOpen(sandbox);
  const calls: string[] = [];
  manager.register("G I", () => calls.push("page"), { suppressInPopups: true });
  manager.register("G I", () => calls.push("dialog"), { suppressInPopups: false });

  fireKey("g");
  popup.returns(true);
  fireKey("i");
  assert.deepEqual(calls, ["dialog"]);
  popup.returns(false);
  fireKey("g");
  fireKey("i");
  assert.deepEqual(calls, ["dialog", "page"]);
});

QUnit.test(
  "onPending: a sequence unregistered by an earlier onPending in the same keydown is not notified",
  (assert) => {
    const manager = createHotkeyManager();
    const pendingB: number[] = [];
    // Declared before `a` so a's onPending can reach it; assigned right after.
    let b: { unregister(): void } | null = null;

    manager.register("x g i", () => {}, {
      onPending: (info) => {
        if (info.completedSteps === 2) b!.unregister();
      },
    });
    b = manager.register("x g h", () => {}, {
      onPending: (info) => {
        pendingB.push(info.completedSteps);
      },
    });

    fireKey("x");
    fireKey("g");

    assert.deepEqual(pendingB, [1], "b is notified for x, not for g after it was unregistered");
  },
);

QUnit.test("destroying the manager during a progress callback skips remaining notifications", (assert) => {
  const manager = createHotkeyManager();
  const events: string[] = [];
  manager.register("G X I", () => {}, {
    onPending: ({ completedSteps }) => {
      events.push("first " + completedSteps);
      if (completedSteps === 2) manager.destroy();
    },
  });
  const sibling = manager.register("G X H", () => {}, {
    onPending: ({ completedSteps }) => events.push("second " + completedSteps),
  });
  fireKey("g");
  fireKey("x");
  assert.notOk(sibling.isActive);
  assert.deepEqual(events, ["first 1", "second 1", "first 2"]);
});

// ──────────────────────────────────────────────
// One keypress stays stable across callbacks
// ──────────────────────────────────────────────

QUnit.test("A step after the deadline misses even when the expiry timer has not run", (assert) => {
  const manager = createHotkeyManager();
  const now = sandbox.stub(performance, "now").returns(0);
  let count = 0;
  manager.register(
    "G I",
    () => {
      count++;
    },
    { timeout: 15 },
  );

  fireKey("g");
  // Advance monotonic time without running any timers or moving the system clock.
  now.returns(15);
  fireKey("i");
  assert.strictEqual(count, 0, "the deadline is exclusive, even before the timer runs");

  fireKey("g");
  now.returns(29);
  fireKey("i");
  assert.strictEqual(count, 1, "I within the deadline still completes");
});

QUnit.test("enabling a sequence in a chord callback takes effect on the next press", (assert) => {
  const manager = createHotkeyManager();
  let count = 0;
  const sequence = manager.register("G I", () => count++, { enabled: false });
  const chord = manager.register("G", () => sequence.setOptions({ enabled: true }));
  fireKey("g");
  fireKey("i");
  assert.strictEqual(count, 0);
  chord.unregister();
  fireKey("g");
  fireKey("i");
  assert.strictEqual(count, 1);
});

QUnit.test("overlapping prefixes evaluate one enabled predicate per press", (assert) => {
  const manager = createHotkeyManager();
  let reads = 0;
  let count = 0;
  manager.register("G G I", () => count++, {
    enabled: () => {
      reads++;
      return true;
    },
  });
  fireKey("g");
  fireKey("g");
  fireKey("i");
  assert.strictEqual(count, 1);
  assert.strictEqual(reads, 3);
});

QUnit.test("setOptions: disable and re-enable without a keypress drops pending progress", (assert) => {
  const manager = createHotkeyManager();
  let count = 0;
  const handle = manager.register("G I", () => {
    count++;
  });

  fireKey("g");
  handle.setOptions({ enabled: false });
  handle.setOptions({ enabled: true });
  fireKey("i");
  assert.strictEqual(count, 0, "I does not resume progress made before the disable");

  fireKey("g");
  fireKey("i");
  assert.strictEqual(count, 1, "A fresh G I completes after re-enabling");
});

for (const removeOn of ["first", "last"]) {
  QUnit.test(`a predicate can unregister the sequence on its ${removeOn} step`, (assert) => {
    const manager = createHotkeyManager();
    const pending = sinon.spy();
    const action = sinon.spy();
    let step = "first";
    const handle = manager.register("G I", action, {
      enabled: () => {
        if (step === removeOn) handle.unregister();
        return true;
      },
      onPending: pending,
    });
    fireKey("g");
    step = "last";
    fireKey("i");
    assert.notOk(handle.isActive, "The predicate ran and removed the sequence");
    assert.strictEqual(pending.callCount, removeOn === "first" ? 0 : 1);
    assert.ok(action.notCalled);
  });
}

QUnit.test("A sequence registered by an enabled predicate does not start on the same key", (assert) => {
  const manager = createHotkeyManager();
  let hCount = 0;
  let hPending = 0;
  let added = false;
  manager.register("G I", () => {}, {
    enabled: () => {
      if (!added) {
        added = true;
        manager.register(
          "G H",
          () => {
            hCount++;
          },
          {
            onPending: () => {
              hPending++;
            },
          },
        );
      }
      return true;
    },
  });

  fireKey("g");
  assert.strictEqual(hPending, 0, "G H reports no progress on the G that registered it");
  fireKey("h");
  assert.strictEqual(hCount, 0, "G H does not complete from that G");

  fireKey("g");
  fireKey("h");
  assert.strictEqual(hCount, 1, "G H completes on the next press");
});

QUnit.test("a sibling predicate can disable a sequence that just matched its prefix", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  const pending = sinon.spy();
  const first = manager.register("G I", action, { onPending: pending });
  const sibling = manager.register("G H", () => {}, {
    enabled: () => {
      first.setOptions({ enabled: false });
      return true;
    },
  });
  fireKey("g");
  assert.ok(pending.notCalled);
  sibling.unregister();
  first.setOptions({ enabled: true });
  fireKey("i");
  assert.ok(action.notCalled, "The disabled prefix is gone");
  fireKey("g");
  fireKey("i");
  assert.ok(pending.calledOnce);
  assert.ok(action.calledOnce);
});

QUnit.test("a progress callback can reset the whole press before later notifications", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  const first = manager.register("G I", () => calls.push("inbox"), {
    onPending: () => {
      calls.push("reset");
      manager.suspendDispatch().release();
    },
  });
  manager.register("G H", () => calls.push("help"), { onPending: () => calls.push("pending") });
  fireKey("g");
  fireKey("h");
  first.unregister();
  fireKey("g");
  fireKey("h");
  assert.deepEqual(calls, ["reset", "pending", "help"]);
});

QUnit.test("a reset during an intermediate predicate discards progress for that press", (assert) => {
  const manager = createHotkeyManager();
  let active = true;
  const calls: string[] = [];
  manager.register("X G I", () => calls.push("done"), {
    enabled: () => {
      if (!active) manager.suspendDispatch().release();
      return true;
    },
    onPending: ({ nextKey }) => calls.push(nextKey),
  });
  fireKey("x");
  active = false;
  fireKey("g");
  active = true;
  fireKey("i");
  for (const key of ["x", "g", "i"]) fireKey(key);
  assert.deepEqual(calls, ["G", "G", "I", "done"]);
});

QUnit.test("destruction inside a predicate invalidates the handle and stops the entire press", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  const pending = sinon.spy();
  const handle = manager.register("G I", action, {
    onPending: pending,
    enabled: () => {
      manager.destroy();
      return true;
    },
  });
  assert.ok(handle.isActive);
  fireKey("g");
  fireKey("i");
  assert.notOk(handle.isActive);
  assert.ok(pending.notCalled);
  assert.ok(action.notCalled);
});

QUnit.test("an active continuation can beat a longer global sequence that started earlier", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  manager.register("X G I", () => calls.push("global"));
  manager.register("G I", () => calls.push("local"), { scope: "editor" });
  const scope = manager.pushScope("editor");
  for (const key of ["x", "g", "i"]) fireKey(key);
  scope.release();
  for (const key of ["x", "g", "i"]) fireKey(key);
  assert.deepEqual(calls, ["local", "global"]);
});

QUnit.test("completion reports the final chord and protects its parsed modifiers", (assert) => {
  const manager = createHotkeyManager();
  const calls: string[] = [];
  manager.register("G Ctrl+K Shift+S", (_event, { parsedHotkey }) => {
    calls.push([...parsedHotkey.modifiers, parsedHotkey.key].join("+"));
    parsedHotkey.key = "H";
    (parsedHotkey.modifiers as CanonicalModifier[]).push("Control");
  });
  for (let i = 0; i < 2; i++) {
    fireKey("g");
    fireKey("k", { ctrlKey: true });
    fireKey("S", { shiftKey: true });
  }
  assert.deepEqual(calls, ["Shift+S", "Shift+S"]);
  assert.strictEqual(manager.getRegistrations()[0]?.normalizedHotkey, "G Control+K Shift+S");
});

QUnit.test("scoped introspection does not evaluate unrelated sequence predicates", (assert) => {
  const manager = createHotkeyManager();
  const unrelated = sinon.stub().returns(true);
  manager.register("G I", () => {}, { scope: "editor" });
  manager.register("G S", () => {}, { scope: "settings", enabled: unrelated });
  assert.deepEqual(
    manager.getRegistrationsForScope("editor").map((reg) => reg.hotkey),
    ["G I"],
  );
  assert.ok(unrelated.notCalled);
  manager.getRegistrations();
  assert.ok(unrelated.calledOnce);
});
