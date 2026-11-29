import { ConflictBehavior } from "ui5/hotkeys/library";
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

QUnit.test("2-key sequence fires callback", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G E", () => {
    called = true;
  });

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.ok(called, "G E sequence fired");
});

QUnit.test("Timeout resets sequence", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { timeout: 100 },
  );

  fireKey("g");
  clock.tick(200);
  fireKey("e");

  assert.notOk(called, "Sequence did not fire after timeout");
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

QUnit.test("Mismatch resets sequence", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G E", () => {
    called = true;
  });

  fireKey("g");
  clock.tick(50);
  fireKey("x");
  clock.tick(50);
  fireKey("e");

  assert.notOk(called, "Sequence did not fire after mismatch");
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

QUnit.test("Active scope sequence wins over global on completion", (assert) => {
  const manager = createHotkeyManager();
  let scopedCalled = false;
  let globalCalled = false;

  manager.register("G E", () => {
    globalCalled = true;
  });
  manager.register(
    "G E",
    () => {
      scopedCalled = true;
    },
    { scope: "editor" },
  );

  manager.pushScope("editor");
  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.ok(scopedCalled, "Scoped sequence fired");
  assert.notOk(globalCalled, "Global sequence did not override scoped sequence");
});

QUnit.test("Disabled sequence does not fire", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { enabled: false },
  );

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.notOk(called, "Disabled sequence did not fire");
});

QUnit.test("Unregister clears pending matches", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const handle = manager.register("G E", () => {
    called = true;
  });

  fireKey("g");

  // Unregister mid-sequence
  handle.unregister();
  assert.notOk(handle.isActive, "Handle is no longer active");

  clock.tick(50);
  fireKey("e");

  assert.notOk(called, "Sequence did not fire after unregister");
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

QUnit.test("getRegistrations normalizes each step in normalizedHotkey for sequences", (assert) => {
  const manager = createHotkeyManager();

  manager.register("ctrl+k ctrl+s", () => {});
  manager.register("g e", () => {});

  const seqs = manager.getRegistrations().filter((r) => r.sequence !== null);
  assert.strictEqual(seqs[0]?.normalizedHotkey, "Control+K Control+S", "Modifier sequence steps are normalized");
  assert.strictEqual(seqs[1]?.normalizedHotkey, "G E", "Letter sequence steps are normalized");
});

QUnit.test("onPending fires on mid-sequence progress", (assert) => {
  const manager = createHotkeyManager();
  const pendingCalls: { completedSteps: number; totalSteps: number; nextKey: string }[] = [];

  manager.register(
    "G E X",
    () => {
      // Full sequence callback - not relevant for this test
    },
    {
      onPending: (info) => {
        pendingCalls.push({
          completedSteps: info.completedSteps,
          totalSteps: info.totalSteps,
          nextKey: info.nextKey,
        });
      },
    },
  );

  fireKey("g");
  clock.tick(0);

  assert.strictEqual(pendingCalls.length, 1, "Pending callback fired after first key");
  assert.strictEqual(pendingCalls[0]!.completedSteps, 1, "1 step completed");
  assert.strictEqual(pendingCalls[0]!.totalSteps, 3, "3 total steps");
  assert.strictEqual(pendingCalls[0]!.nextKey, "E", "Next key is E");
});

QUnit.test("Pending callback error does not crash", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const throwingPending = () => {
    throw new Error("Intentional pending callback error");
  };

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { onPending: throwingPending },
  );

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.ok(called, "Sequence still completes when pending callback throws");

  let secondCalled = false;
  manager.register(
    "H I",
    () => {
      secondCalled = true;
    },
    { onPending: throwingPending },
  );

  fireKey("h");
  clock.tick(50);
  fireKey("i");

  assert.ok(secondCalled, "Manager remains operational after pending callback error");
});

QUnit.test("Sequences are suppressed in input elements by default (auto)", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G E", () => {
    called = true;
  });

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  fireKeyOn(input, "g");
  clock.tick(50);
  fireKeyOn(input, "e");

  assert.notOk(called, "Sequence suppressed when input is focused");
});

QUnit.test("ignoreInputs: false allows sequences in input elements", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  manager.register(
    "Ctrl+K Ctrl+S",
    () => {
      called = true;
    },
    { ignoreInputs: false },
  );

  fireKeyOn(input, "k", { ctrlKey: true });
  clock.tick(50);
  fireKeyOn(input, "s", { ctrlKey: true });
  assert.ok(called, "Ctrl+K Ctrl+S fired inside input");
});

QUnit.test("Mid-sequence input focus drops matches with ignoreInputs", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G E", () => {
    called = true;
  });

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  fireKey("g");
  clock.tick(50);
  fireKeyOn(input, "e");

  assert.notOk(called, "Sequence dropped when focus moves to input mid-sequence");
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

QUnit.test("stopPropagation: false allows propagation on final key", (assert) => {
  const manager = createHotkeyManager();
  let propagated = false;

  // Gate on the final key: intermediate keys never call stopPropagation, so
  // tracking any keydown would be satisfied by the "g" event regardless.
  const listener = (e: KeyboardEvent) => {
    if (e.key === "e") propagated = true;
  };
  document.addEventListener("keydown", listener);

  manager.register("G E", () => {}, { stopPropagation: false });

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.ok(propagated, "Event propagated on final key");
  document.removeEventListener("keydown", listener);
});

// ──────────────────────────────────────────────
// setOptions
// ──────────────────────────────────────────────

QUnit.test("setOptions: toggle enabled off", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const handle = manager.register("G E", () => {
    called = true;
  });

  handle.setOptions({ enabled: false });

  fireKey("g");
  clock.tick(50);
  fireKey("e");
  assert.notOk(called, "Sequence does not fire when disabled via setOptions");
});

QUnit.test("setOptions: disabling mid-sequence drops pending match", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const handle = manager.register("G E", () => {
    called = true;
  });

  fireKey("g");
  handle.setOptions({ enabled: false });

  clock.tick(50);
  fireKey("e");
  assert.notOk(called, "Disabled sequence does not complete when already pending");
});

QUnit.test("Scope change mid-sequence drops pending match", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    { scope: "editor" },
  );

  manager.pushScope("editor");
  fireKey("g");

  manager.popScope("editor");

  clock.tick(50);
  fireKey("e");
  assert.notOk(called, "Sequence does not complete after leaving its scope");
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

QUnit.test("setOptions: update stopPropagation", (assert) => {
  const manager = createHotkeyManager();
  let finalKeyPropagated = false;

  // Gate on the final key: intermediate keys never call stopPropagation, so
  // tracking any keydown would be satisfied by the "g" event regardless.
  const listener = (e: KeyboardEvent) => {
    if (e.key === "e") finalKeyPropagated = true;
  };
  document.addEventListener("keydown", listener);

  const handle = manager.register("G E", () => {});
  handle.setOptions({ stopPropagation: false });

  fireKey("g");
  clock.tick(50);
  fireKey("e");

  assert.ok(finalKeyPropagated, "Final key propagates after setOptions({ stopPropagation: false })");
  document.removeEventListener("keydown", listener);
});

QUnit.test("setOptions: update ignoreInputs", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  const handle = manager.register("G E", () => {
    called = true;
  });

  const input = document.createElement("input");
  input.type = "text";
  fixture.appendChild(input);

  handle.setOptions({ ignoreInputs: false });

  fireKeyOn(input, "g");
  clock.tick(50);
  fireKeyOn(input, "e");
  assert.ok(called, "Plain-key sequence fires in input after setOptions({ ignoreInputs: false })");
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

QUnit.test("enabled function throwing: sequence does not start", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G E",
    () => {
      called = true;
    },
    {
      enabled: () => {
        throw new Error("Intentional enabled() error");
      },
    },
  );

  fireKey("g");
  clock.tick(50);
  fireKey("e");
  assert.notOk(called, "Sequence not started when enabled() throws");
});

// ──────────────────────────────────────────────
// suppressInPopups
// ──────────────────────────────────────────────

QUnit.test("suppressInPopups: suppresses sequence when popup is open", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G I",
    () => {
      called = true;
    },
    { suppressInPopups: true },
  );

  stubPopupOpen(sandbox, true);

  fireKey("g");
  clock.tick(50);
  fireKey("i");

  assert.notOk(called, "Sequence suppressed when popup is open");
});

QUnit.test("suppressInPopups: true (default) suppresses sequence when popup is open", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register("G I", () => {
    called = true;
  });

  stubPopupOpen(sandbox, true);

  fireKey("g");
  clock.tick(50);
  fireKey("i");

  assert.notOk(called, "Sequence suppressed with popup open (default suppressInPopups: true)");
});

QUnit.test("suppressInPopups: false fires sequence even with popup open", (assert) => {
  const manager = createHotkeyManager();
  let called = false;

  manager.register(
    "G I",
    () => {
      called = true;
    },
    { suppressInPopups: false },
  );

  stubPopupOpen(sandbox, true);

  fireKey("g");
  clock.tick(50);
  fireKey("i");

  assert.ok(called, "Sequence fires with popup open when suppressInPopups is false");
});

QUnit.test("suppressInPopups: mid-sequence popup opening drops the match", (assert) => {
  const manager = createHotkeyManager();
  let called = false;
  let popupOpen = false;

  manager.register(
    "G I",
    () => {
      called = true;
    },
    { suppressInPopups: true },
  );

  stubPopupOpen(sandbox).callsFake(() => popupOpen);

  // First key with popup closed
  fireKey("g");
  clock.tick(50);

  // Open popup before second key
  popupOpen = true;
  fireKey("i");

  assert.notOk(called, "Sequence dropped when popup opens mid-sequence");
});

QUnit.test("suppressInPopups: setOptions updates suppression", (assert) => {
  const manager = createHotkeyManager();
  let count = 0;

  const handle = manager.register(
    "G I",
    () => {
      count++;
    },
    { suppressInPopups: true },
  );

  stubPopupOpen(sandbox, true);

  fireKey("g");
  clock.tick(50);
  fireKey("i");
  assert.strictEqual(count, 0, "Sequence suppressed with popup open");

  handle.setOptions({ suppressInPopups: false });
  fireKey("g");
  clock.tick(50);
  fireKey("i");
  assert.strictEqual(count, 1, "Sequence fires after setOptions({ suppressInPopups: false })");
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

QUnit.test("onPending: a sibling sequence starts when no callback destroys the manager", (assert) => {
  const manager = createHotkeyManager();
  let pendingB = 0;
  manager.register("g i", () => {}, { onPending: () => {} });
  manager.register("g h", () => {}, {
    onPending: () => {
      pendingB++;
    },
  });

  fireKey("g");

  assert.strictEqual(pendingB, 1, "b is notified on g");
});

QUnit.test("onPending: destroying the manager from onPending stops sibling sequences", (assert) => {
  const manager = createHotkeyManager();
  let pendingB = 0;
  manager.register("g i", () => {}, { onPending: () => manager.destroy() });
  manager.register("g h", () => {}, {
    onPending: () => {
      pendingB++;
    },
  });

  fireKey("g");

  assert.strictEqual(pendingB, 0, "b is not notified after the manager was destroyed");
});
