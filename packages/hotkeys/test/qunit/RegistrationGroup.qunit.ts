import { ConflictBehavior } from "ui5/hotkeys/library";
import { createHotkeyManager, destroyHotkeyManager, fireKey } from "./test-helpers";

QUnit.module("RegistrationGroup", {
  beforeEach() {
    destroyHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

QUnit.test("group.register delegates to manager and tracks handle", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  let called = false;

  const handle = group.register("F5", () => {
    called = true;
  });

  assert.ok(handle.isActive, "Handle is active");
  assert.strictEqual(group.size, 1, "Group size is 1");
  assert.strictEqual(manager.getRegistrations().length, 1, "Manager has 1 registration");

  fireKey("F5");
  assert.ok(called, "Callback fires via group registration");
});

QUnit.test("a group keeps a completed sequence available until its handle is removed", (assert) => {
  const group = createHotkeyManager().createGroup();
  const action = sinon.spy();
  const handle = group.register("G I", action);
  fireKey("g");
  assert.ok(action.notCalled);
  fireKey("i");
  assert.ok(action.calledOnce);
  assert.strictEqual(group.size, 1);
  handle.unregister();
  fireKey("g");
  fireKey("i");
  assert.ok(action.calledOnce);
  assert.strictEqual(group.size, 0);
});

QUnit.test("getRegistrations returns both hotkeys and sequences for this group", (assert) => {
  const manager = createHotkeyManager();
  const groupA = manager.createGroup();
  const groupB = manager.createGroup();

  const aHotkey = groupA.register("F5", () => {}, { description: "A" });
  groupA.register("G I", () => {}, { description: "A-seq" });

  groupB.register("F6", () => {}, { description: "B" });
  groupB.register("G H", () => {}, { description: "B-seq" });

  const aRegistrations = groupA.getRegistrations();
  const aSequences = aRegistrations.filter((r) => r.sequence !== null);

  assert.strictEqual(aRegistrations.length, 2, "Group A returns both hotkey and sequence registrations");
  assert.strictEqual(aRegistrations[0]?.id, aHotkey.id, "Hotkey registration id matches Group A handle");
  assert.strictEqual(aSequences.length, 1, "Group A has one sequence registration");
  assert.strictEqual(aSequences[0]?.description, "A-seq", "Sequence registration belongs to Group A");

  aHotkey.unregister();
  assert.strictEqual(groupA.getRegistrations().length, 1, "Unregistered group hotkey is removed from introspection");
});

QUnit.test("destroyAll unregisters all handles", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  let hotkeyCalled = false;

  group.register("F5", () => {
    hotkeyCalled = true;
  });
  group.register("F6", () => {});

  assert.strictEqual(group.size, 2, "Group has 2 registrations");
  assert.strictEqual(manager.getRegistrations().length, 2, "Manager has 2 registrations");

  group.destroyAll();

  assert.ok(group.isDestroyed, "Group is destroyed");
  assert.strictEqual(group.size, 0, "Group size is 0 after destroyAll");
  assert.strictEqual(manager.getRegistrations().length, 0, "Manager has 0 registrations");

  fireKey("F5");
  assert.notOk(hotkeyCalled, "Callback does not fire after destroyAll");
});

QUnit.test("destroyAll only affects its own group", (assert) => {
  const manager = createHotkeyManager();
  const groupA = manager.createGroup();
  const groupB = manager.createGroup();

  let aCalled = false;
  let bCalled = false;

  groupA.register("F5", () => {
    aCalled = true;
  });
  groupB.register("F8", () => {
    bCalled = true;
  });

  assert.strictEqual(manager.getRegistrations().length, 2, "Two registrations before cleanup");

  groupA.destroyAll();

  assert.ok(groupA.isDestroyed, "Group A is destroyed");
  assert.notOk(groupB.isDestroyed, "Group B remains active");
  assert.strictEqual(manager.getRegistrations().length, 1, "Only Group A registrations were removed");

  fireKey("F5");
  fireKey("F8");

  assert.notOk(aCalled, "Group A callback no longer fires");
  assert.ok(bCalled, "Group B callback still fires");
});

QUnit.test("manager destroy finalizes group lifecycle", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();

  const hotkeyHandle = group.register("F5", () => {});
  const sequenceHandle = group.register("G I", () => {});

  manager.destroy();

  assert.ok(group.isDestroyed, "Group is destroyed when manager is destroyed");
  assert.strictEqual(group.size, 0, "Group size is 0 after manager destroy");
  assert.notOk(hotkeyHandle.isActive, "Hotkey handle is inactive after manager destroy");
  assert.notOk(sequenceHandle.isActive, "Sequence handle is inactive after manager destroy");
  assert.throws(
    () => group.register("F6", () => {}),
    /destroyed RegistrationGroup/,
    "Group rejects new registrations after manager destroy",
  );
});

QUnit.test("size reflects active registrations", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();

  const h1 = group.register("F5", () => {});
  group.register("F6", () => {});

  assert.strictEqual(group.size, 2, "Size is 2 after two registrations");

  h1.unregister();
  assert.strictEqual(group.size, 1, "Size decrements when individual handle is unregistered");
});

QUnit.test("Registering on a destroyed group throws", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();

  group.destroyAll();

  assert.throws(
    () => group.register("F5", () => {}),
    /destroyed RegistrationGroup/,
    "register throws on destroyed group",
  );
});

// ──────────────────────────────────────────────
// Per-registration onPending callback
// ──────────────────────────────────────────────

QUnit.test("onPending fires on intermediate key and dies with unregister", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const calls: string[] = [];

  const handle = group.register("G I", () => {}, {
    onPending: () => {
      calls.push("pending");
    },
  });

  fireKey("g");
  assert.strictEqual(calls.length, 1, "onPending fires on intermediate key");

  handle.unregister();

  // New sequence without onPending - should not fire the old callback
  group.register("G I", () => {});
  fireKey("g");
  assert.strictEqual(calls.length, 1, "onPending does not fire after unregister");
  group.destroyAll();
});

QUnit.test("replacement, unregister and teardown release both kinds of handle with readable metadata", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const old = group.register("J", () => {}, { description: "first" });
  const sequence = group.register("G I", () => {});
  sequence.setOptions({ description: "inbox" });
  const current = group.register("J", () => {}, { conflictBehavior: ConflictBehavior.Replace });
  const { unregister } = sequence;
  unregister();
  unregister();

  assert.notOk(old.isActive);
  assert.strictEqual(group.size, 1);
  assert.deepEqual(
    group.getRegistrations().map((info) => info.id),
    [current.id],
  );
  group.destroyAll();
  for (const handle of [old, sequence, current]) {
    assert.notOk(handle.isActive);
    assert.throws(() => handle.setOptions({ enabled: true }), /unregistered/);
  }
  assert.strictEqual(old.description, "first");
  assert.strictEqual(sequence.description, "inbox");
  assert.deepEqual(sequence.sequence, ["G", "I"]);
});
