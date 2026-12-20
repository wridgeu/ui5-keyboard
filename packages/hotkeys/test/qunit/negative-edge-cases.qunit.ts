import { ConflictBehavior, UnhandledReason } from "ui5/hotkeys/library";
import { createHotkeyManager, destroyHotkeyManager, fireKey, fireKeyOn } from "./test-helpers";
import Log from "sap/base/Log";

const fixture = document.getElementById("qunit-fixture")!;

const managerHooks = { afterEach: destroyHotkeyManager };

// ──────────────────────────────────────────────
// Conflict behavior edge cases
// ──────────────────────────────────────────────

QUnit.module("Negative / Edge-Case - Conflict behavior", managerHooks);

QUnit.test("ConflictBehavior.Error: target-bound vs document-bound in same scope does not conflict", (assert) => {
  const manager = createHotkeyManager();
  const div = document.createElement("div");
  div.tabIndex = 0;
  fixture.appendChild(div);

  // Register on document (target: null)
  manager.register("F3", () => {}, { conflictBehavior: ConflictBehavior.Error });

  // Register on specific target - different target, same scope: should NOT throw
  manager.register("F3", () => {}, { target: div, conflictBehavior: ConflictBehavior.Error });

  assert.strictEqual(manager.getRegistrations().length, 2, "Both registrations co-exist");
});

QUnit.test("ConflictBehavior.Error: same hotkey on different scopes does not conflict", (assert) => {
  const manager = createHotkeyManager();

  manager.register("Escape", () => {}, { scope: "editor", conflictBehavior: ConflictBehavior.Error });
  manager.register("Escape", () => {}, { scope: "dialog", conflictBehavior: ConflictBehavior.Error });

  assert.strictEqual(manager.getRegistrations().length, 2, "Both registrations co-exist in different scopes");
});

QUnit.test("ConflictBehavior.Error: same target in same scope DOES conflict", (assert) => {
  const manager = createHotkeyManager();
  const div = document.createElement("div");
  div.tabIndex = 0;
  fixture.appendChild(div);

  manager.register("F5", () => {}, { target: div, conflictBehavior: ConflictBehavior.Error });

  assert.throws(
    () => manager.register("F5", () => {}, { target: div, conflictBehavior: ConflictBehavior.Error }),
    /already registered/,
    "Same hotkey on same target in same scope throws",
  );
});

QUnit.test("ConflictBehavior.Error: callback targets with same hotkey do not throw (resolved lazily)", (assert) => {
  const manager = createHotkeyManager();
  const a = document.createElement("div");
  const b = document.createElement("div");

  manager.register("F9", () => {}, { target: () => a, conflictBehavior: ConflictBehavior.Error });
  // A second callback target may resolve to a different element. The conflict
  // cannot be proven at registration time, so registration must NOT throw.
  manager.register("F9", () => {}, { target: () => b, conflictBehavior: ConflictBehavior.Error });

  assert.strictEqual(manager.getRegistrations().length, 2, "Both callback-target registrations co-exist");
});

QUnit.test("ConflictBehavior.Replace: callback targets with same hotkey are not silently removed", (assert) => {
  const manager = createHotkeyManager();
  const a = document.createElement("div");
  const b = document.createElement("div");

  manager.register("F10", () => {}, { target: () => a, conflictBehavior: ConflictBehavior.Replace });
  // Replace must not drop the first registration: the callbacks may resolve to
  // different elements, so the "conflict" is unprovable at registration time.
  manager.register("F10", () => {}, { target: () => b, conflictBehavior: ConflictBehavior.Replace });

  assert.strictEqual(manager.getRegistrations().length, 2, "Distinct callback-target registration is preserved");
});

QUnit.test("ConflictBehavior.Error: re-rendered element with same id conflicts via id-index", (assert) => {
  const manager = createHotkeyManager();
  const original = document.createElement("div");
  original.id = "hk-conflict-rerender";
  original.tabIndex = 0;
  fixture.appendChild(original);

  manager.register("F8", () => {}, { target: original, conflictBehavior: ConflictBehavior.Error });

  // Simulate re-render: new DOM node with same id
  const replacement = document.createElement("div");
  replacement.id = "hk-conflict-rerender";
  replacement.tabIndex = 0;
  original.replaceWith(replacement);

  assert.throws(
    () => manager.register("F8", () => {}, { target: replacement, conflictBehavior: ConflictBehavior.Error }),
    /already registered/,
    "Detects conflict via targetIdIndex when DOM node is replaced with same id",
  );
});

QUnit.test("ConflictBehavior.Replace: re-rendered element with same id replaces via id-index", (assert) => {
  const manager = createHotkeyManager();
  let oldCalled = false;
  let newCalled = false;

  const original = document.createElement("div");
  original.id = "hk-replace-rerender";
  original.tabIndex = 0;
  fixture.appendChild(original);

  manager.register(
    "F8",
    () => {
      oldCalled = true;
    },
    { target: original, conflictBehavior: ConflictBehavior.Replace },
  );

  const replacement = document.createElement("div");
  replacement.id = "hk-replace-rerender";
  replacement.tabIndex = 0;
  original.replaceWith(replacement);

  manager.register(
    "F8",
    () => {
      newCalled = true;
    },
    { target: replacement, conflictBehavior: ConflictBehavior.Replace },
  );

  fireKeyOn(replacement, "F8");
  assert.notOk(oldCalled, "Old registration was replaced");
  assert.ok(newCalled, "New registration fires on replacement element");
});

QUnit.test("ConflictBehavior.Error: failed registration does not pollute state", (assert) => {
  const manager = createHotkeyManager();
  let firstCalled = false;

  manager.register(
    "F8",
    () => {
      firstCalled = true;
    },
    { conflictBehavior: ConflictBehavior.Error },
  );

  assert.throws(
    () => manager.register("F8", () => {}, { conflictBehavior: ConflictBehavior.Error }),
    /already registered/,
  );

  // Only the first registration should exist
  assert.strictEqual(manager.getRegistrations().length, 1, "Failed registration not stored");

  fireKey("F8");
  assert.ok(firstCalled, "Original registration still fires after failed conflict");
});

/** Two nodes sharing one id: the original and its rerendered replacement. */
function createRerenderPair(id: string): { original: HTMLElement; replacement: HTMLElement } {
  const original = document.createElement("div");
  original.id = id;
  original.tabIndex = 0;
  fixture.appendChild(original);
  const replacement = document.createElement("div");
  replacement.id = id;
  replacement.tabIndex = 0;
  return { original, replacement };
}

QUnit.test(
  "ConflictBehavior.Replace: retargeting onto a same-id rerender keeps the registration removable",
  (assert) => {
    const manager = createHotkeyManager();
    const { original, replacement } = createRerenderPair("hk-retarget-replace");
    let calls = 0;
    const handle = manager.register(
      "F8",
      () => {
        calls++;
      },
      { target: original, conflictBehavior: ConflictBehavior.Replace },
    );
    original.replaceWith(replacement);

    handle.setOptions({ target: replacement });
    assert.ok(handle.isActive, "Retarget does not replace the registration with itself");
    fireKeyOn(replacement, "F8");
    assert.strictEqual(calls, 1, "Fires on the replacement");

    handle.unregister();
    fireKeyOn(replacement, "F8");
    assert.strictEqual(calls, 1, "Does not fire after unregister");
    assert.strictEqual(manager.getRegistrationsForScope("__global__").length, 0, "Nothing left in the scope index");
  },
);

QUnit.test("ConflictBehavior.Error: retargeting onto a same-id rerender does not conflict with itself", (assert) => {
  const manager = createHotkeyManager();
  const { original, replacement } = createRerenderPair("hk-retarget-error");
  let calls = 0;
  const handle = manager.register(
    "F8",
    () => {
      calls++;
    },
    { target: original, conflictBehavior: ConflictBehavior.Error },
  );
  original.replaceWith(replacement);

  handle.setOptions({ target: replacement });
  fireKeyOn(replacement, "F8");
  assert.strictEqual(calls, 1, "Fires on the replacement");
});

QUnit.test("a rerender preserves a binding but moving onto a different binding warns", (assert) => {
  const manager = createHotkeyManager();
  const { original, replacement } = createRerenderPair("hk-retarget-warn");
  const other = document.createElement("div");
  fixture.append(other);
  const handle = manager.register("F8", () => {}, { target: original });
  manager.register("F8", () => {}, { target: other });
  original.replaceWith(replacement);

  const warnings = sinon.stub(Log, "warning");
  try {
    handle.setOptions({ target: replacement });
    assert.ok(warnings.notCalled, "The same registration can follow its replacement DOM node");
    handle.setOptions({ target: other });
    assert.ok(warnings.calledOnce);
    assert.ok(String(warnings.firstCall.args[0]).includes("already registered"));
  } finally {
    warnings.restore();
  }
});

QUnit.module("Sequence predicates", managerHooks);

for (const failure of ["disabled", "throws"]) {
  QUnit.test(
    `a predicate that ${failure === "disabled" ? "returns false" : "throws"} on the final step discards progress`,
    (assert) => {
      const manager = createHotkeyManager();
      const action = sinon.spy();
      const pending = sinon.spy();
      let fail = false;
      manager.register("G E", action, {
        onPending: pending,
        enabled: () => {
          if (fail && failure === "throws") throw new Error("Cannot determine availability");
          return !fail;
        },
      });

      fireKey("g");
      assert.ok(pending.calledOnce);
      fail = true;
      fireKey("e");
      fail = false;
      fireKey("e");
      assert.ok(action.notCalled, "The failed step cannot be retried on its own");
      fireKey("g");
      fireKey("e");
      assert.ok(action.calledOnce, "A fresh sequence works");
    },
  );
}

QUnit.module("Callback failures and removal", managerHooks);

QUnit.test("a throwing command sees browser cancellation, logs once per press and leaves dispatch usable", (assert) => {
  const manager = createHotkeyManager();
  const log = sinon.stub(Log, "error");
  try {
    const failure = new Error("Save failed");
    const observed: boolean[] = [];
    const other = sinon.spy();
    manager.register("F1", (event) => {
      observed.push(event.defaultPrevented);
      throw failure;
    });
    manager.register("F2", other);
    fireKey("F1");
    fireKey("F1");
    fireKey("F2");
    assert.deepEqual(observed, [true, true]);
    assert.ok(log.calledTwice);
    assert.strictEqual(log.firstCall.args[1], failure);
    assert.ok(other.calledOnce);
  } finally {
    log.restore();
  }
});

QUnit.test("a command can remove itself and release the next key", (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy(() => handle.unregister());
  const handle = manager.register("F7", action);
  assert.ok(fireKey("F7").defaultPrevented);
  assert.notOk(handle.isActive);
  assert.notOk(fireKey("F7").defaultPrevented);
  assert.ok(action.calledOnce);
});

// ══════════════════════════════════════════════
// Suspend guard abuse
// ══════════════════════════════════════════════

QUnit.module("Negative / Edge-Case - Suspend guard abuse", managerHooks);

QUnit.test("Guard release during unhandled callback does not affect current event", (assert) => {
  const manager = createHotkeyManager();
  const guard = manager.suspendDispatch("will-release-in-callback");
  const reasons: string[] = [];

  manager.setUnhandledHandler((ctx) => {
    reasons.push(ctx.reason);
    // Release the guard inside the unhandled callback
    guard.release();
  });

  // First event - guard is active, so Suspended reason is emitted
  fireKey("F5");
  assert.strictEqual(reasons[0], UnhandledReason.Suspended, "First event: Suspended");
  assert.notOk(manager.isDispatchSuspended(), "Guard released inside callback");

  // Second event - guard was released, so now it's NoMatch (no registrations)
  fireKey("F5");
  assert.strictEqual(reasons[1], UnhandledReason.NoMatch, "Second event: NoMatch (guard released)");
});

// ══════════════════════════════════════════════
// Destroyed manager method calls
// ══════════════════════════════════════════════

QUnit.module("Negative / Edge-Case - Destroyed manager method calls", managerHooks);

// One row per `_assertAlive` call site in HotkeyManager. `register()` gets a
// single row: `_assertAlive` is its first statement, ahead of any sequence
// parsing, so a "G I" spelling exercises nothing the plain key does not.
const destroyedGuardCases: [name: string, call: (manager: ReturnType<typeof createHotkeyManager>) => void][] = [
  ["register", (manager) => manager.register("F5", () => {})],
  ["createRecorder", (manager) => manager.createRecorder({ onRecord: () => {} })],
  ["createGroup", (manager) => manager.createGroup()],
  ["setUnhandledHandler", (manager) => manager.setUnhandledHandler(() => {})],
  ["addGenericRootId", (manager) => manager.addGenericRootId("custom-root")],
  ["removeGenericRootId", (manager) => manager.removeGenericRootId("custom-root")],
  ["suspendDispatch", (manager) => manager.suspendDispatch("after-destroy")],
  ["setActive", (manager) => manager.setActive(true)],
  ["pushScope", (manager) => manager.pushScope("editor")],
  ["popScope", (manager) => manager.popScope("editor")],
  ["resetToGlobalScope", (manager) => manager.resetToGlobalScope()],
];

destroyedGuardCases.forEach(([name, call]) => {
  QUnit.test(`${name}() on destroyed manager throws`, (assert) => {
    const manager = createHotkeyManager();
    manager.destroy();

    assert.throws(() => call(manager), /destroyed/i, `${name}() throws on destroyed manager`);
  });
});

// ══════════════════════════════════════════════
// Recorder abuse
// ══════════════════════════════════════════════

QUnit.module("Negative / Edge-Case - Recorder abuse", managerHooks);

QUnit.test("destroying a recorder stops cancellation callbacks", (assert) => {
  const cancel = sinon.spy();
  const recorder = createHotkeyManager().createRecorder({ onRecord: () => {}, onCancel: cancel });
  recorder.start();
  recorder.cancel();
  assert.ok(cancel.calledOnce);
  recorder.start();
  recorder.destroy();
  recorder.cancel();
  assert.ok(cancel.calledOnce, "Neither destroy nor a later cancel invokes the callback");
});

QUnit.test("onRecord callback throws - manager remains functional", (assert) => {
  const manager = createHotkeyManager();
  const recorder = manager.createRecorder({
    onRecord: () => {
      throw new Error("Intentional onRecord error");
    },
  });

  recorder.start();
  fireKey("F5");

  assert.notOk(recorder.isRecording, "Recorder stopped despite callback throw");

  // Manager should still dispatch normally
  let managerFired = false;
  manager.register("F8", () => {
    managerFired = true;
  });
  fireKey("F8");
  assert.ok(managerFired, "Manager dispatches normally after recorder callback throw");

  recorder.destroy();
});

QUnit.test("onRecord callback throws - later window bubble listeners do not see the event", (assert) => {
  const manager = createHotkeyManager();
  const recorder = manager.createRecorder({
    onRecord: () => {
      throw new Error("Intentional onRecord error");
    },
  });

  const external = sinon.spy();
  window.addEventListener("keydown", external, { once: true });
  recorder.start();
  fireKey("F5");
  assert.ok(external.notCalled, "the failed recording still consumed the event");
  fireKey("F5");
  assert.ok(external.calledOnce, "the next press reached the window listener");
});

QUnit.test("onCancel callback throws - recorder stops and manager remains functional", (assert) => {
  const manager = createHotkeyManager();
  const recorder = manager.createRecorder({
    onRecord: () => {},
    onCancel: () => {
      throw new Error("Intentional onCancel error");
    },
  });

  recorder.start();
  // Escape triggers cancel() → onCancel throws → caught by pipeline try-catch
  fireKey("Escape");

  assert.notOk(recorder.isRecording, "Recorder stopped despite onCancel throw");

  // Manager should still dispatch normally
  let managerFired = false;
  manager.register("F8", () => {
    managerFired = true;
  });
  fireKey("F8");
  assert.ok(managerFired, "Manager dispatches normally after onCancel callback throw");

  recorder.destroy();
});

// ══════════════════════════════════════════════
// Target-scoped edge cases
// ══════════════════════════════════════════════

QUnit.module("Negative / Edge-Case - Target-scoped", managerHooks);

QUnit.test("Target removed and re-added - hotkey resumes", (assert) => {
  const manager = createHotkeyManager();
  const target = document.createElement("div");
  fixture.appendChild(target);

  let callCount = 0;
  manager.register(
    "Escape",
    () => {
      callCount++;
    },
    { target },
  );

  fireKeyOn(target, "Escape");
  assert.strictEqual(callCount, 1, "Fires while target is in DOM");

  target.remove();
  // Re-add to DOM
  fixture.appendChild(target);
  fireKeyOn(target, "Escape");
  assert.strictEqual(callCount, 2, "Fires again after target is re-added to DOM");
});

// ══════════════════════════════════════════════
// Unhandled callback error resilience
// ══════════════════════════════════════════════

QUnit.module("Negative / Edge-Case - Unhandled callback errors", managerHooks);

QUnit.test("Throwing unhandled callback does not break subsequent hotkey dispatch", (assert) => {
  const manager = createHotkeyManager();
  let throwCount = 0;

  manager.setUnhandledHandler(() => {
    throwCount++;
    throw new Error("Intentional unhandled callback error");
  });

  // Fire unmatched key - unhandled throws, but error is caught and logged
  fireKey("F9");
  assert.strictEqual(throwCount, 1, "Unhandled callback was invoked");

  // Now register a real hotkey and verify the manager still works
  let hotkeyFired = false;
  manager.setUnhandledHandler(null); // Clear throwing handler
  manager.register("F5", () => {
    hotkeyFired = true;
  });

  fireKey("F5");
  assert.ok(hotkeyFired, "Hotkey dispatch works after unhandled callback threw");
});

QUnit.test("enabled() throwing - hotkey is disabled and the throw is logged at warning (not error) level", (assert) => {
  const warnSpy = sinon.spy(Log, "warning");
  const errorSpy = sinon.spy(Log, "error");

  try {
    const manager = createHotkeyManager();
    let fired = false;
    manager.register(
      "F8",
      () => {
        fired = true;
      },
      {
        enabled: () => {
          throw new Error("Intentional enabled() error");
        },
      },
    );

    fireKey("F8");

    assert.notOk(fired, "throwing enabled() treats the hotkey as disabled (callback does not fire)");
    const enabledWarnings = warnSpy.getCalls().filter((c) => String(c.args[0]).includes("enabled() threw"));
    assert.ok(enabledWarnings.length >= 1, "the enabled() throw is logged at warning level");
    const enabledErrors = errorSpy.getCalls().filter((c) => String(c.args[0]).includes("enabled()"));
    assert.strictEqual(enabledErrors.length, 0, "the enabled() throw is not logged at error level");
  } finally {
    warnSpy.restore();
    errorSpy.restore();
  }
});

QUnit.module("Asynchronous callbacks", managerHooks);

QUnit.test("a rejected action is reported once, even after the manager is destroyed", async (assert) => {
  const manager = createHotkeyManager();
  const log = sinon.stub(Log, "error");
  const calls: string[] = [];
  const fail = (name: string) => () => {
    calls.push(name);
    return Promise.reject(new Error(name));
  };
  try {
    manager.register("J", fail("chord"));
    manager.register("G I", fail("sequence"), { onPending: fail("pending") });
    manager.setUnhandledHandler(fail("unhandled"));
    const recorder = manager.createRecorder({ onRecord: fail("record"), onCancel: fail("cancel") });

    assert.ok(fireKey("j").defaultPrevented, "a promise does not delay browser cancellation");
    fireKey("g");
    assert.ok(fireKey("i").defaultPrevented);
    fireKey("F8");
    recorder.start();
    fireKey("k");
    recorder.start();
    fireKey("Escape");
    manager.getKeyStateTracker().setChangeCallback(fail("held"));
    fireKey("Shift", { shiftKey: true });
    manager.destroy();

    const expected = ["chord", "pending", "sequence", "unhandled", "record", "cancel", "held"];
    assert.deepEqual(calls, expected, "callbacks start synchronously");
    await Promise.resolve();
    assert.deepEqual(
      log.getCalls().map(({ args }) => String(args[1])),
      expected.map((name) => "Error: " + name),
    );
    assert.deepEqual(calls, expected, "settlement cannot replay a shortcut");
    assert.ok(recorder.isDestroyed);
  } finally {
    log.restore();
  }
});

QUnit.test("a promise cannot grant permission to run a shortcut or start a sequence", async (assert) => {
  const manager = createHotkeyManager();
  const action = sinon.spy();
  // @ts-expect-error A JavaScript caller supplied an async predicate.
  manager.register("J", action, { enabled: async () => true, overrideNative: true });
  // @ts-expect-error Predicate results are required synchronously for sequence steps too.
  manager.register("G I", action, { enabled: async () => true });
  assert.notOk(fireKey("j").defaultPrevented);
  fireKey("g");
  assert.notOk(fireKey("i").defaultPrevented);
  await Promise.resolve();
  assert.ok(action.notCalled);
  assert.deepEqual(
    manager.getRegistrations().map(({ enabled }) => enabled),
    [false, false],
  );
});

QUnit.test("a rejected target or enabled predicate leaves the event untouched", async (assert) => {
  const manager = createHotkeyManager();
  const log = sinon.stub(Log, "error");
  const action = sinon.spy();
  try {
    // @ts-expect-error JavaScript can supply an async target despite the synchronous contract.
    manager.register("K", action, { target: () => Promise.reject(new Error("target")) });
    // @ts-expect-error An async override guard cannot claim the event.
    manager.register("J", action, { enabled: () => Promise.reject(new Error("guard")), overrideNative: true });
    assert.notOk(fireKey("k").defaultPrevented);
    assert.notOk(fireKey("j").defaultPrevented);
    await Promise.resolve();
    assert.ok(action.notCalled);
    assert.deepEqual(
      log.getCalls().map(({ args }) => String(args[1])),
      ["Error: target", "Error: guard"],
    );
  } finally {
    log.restore();
  }
});
