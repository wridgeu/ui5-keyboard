import Router from "sap/ui/core/routing/Router";
import { GLOBAL_SCOPE } from "ui5/hotkeys/library";
import { createHotkeyManager, destroyHotkeyManager, fireKey } from "./test-helpers";

const routers: Router[] = [];

function createRouter(): Router {
  // Empty targets allow real hash parsing without loading views.
  const routes = ["main", "old", "next"].map((name) => ({ name, pattern: name, target: [] }));
  const router = new Router(routes, { async: true }, undefined, {});
  routers.push(router);
  return router;
}

QUnit.module("Router Integration", {
  afterEach() {
    destroyHotkeyManager();
    for (const router of routers) router.destroy();
    routers.length = 0;
  },
});

QUnit.test("Route events alone suffice for scope management", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  // A JavaScript adapter only needs these four methods.
  const events = {
    attachBeforeRouteMatched: router.attachBeforeRouteMatched.bind(router),
    detachBeforeRouteMatched: router.detachBeforeRouteMatched.bind(router),
    attachBypassed: router.attachBypassed.bind(router),
    detachBypassed: router.detachBypassed.bind(router),
  };
  group.enableRouterIntegration(events as Router);
  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main", "Active scope is 'main' after route change");
});

QUnit.test("Route change replaces the previous route's scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main");

  router.fireBeforeRouteMatched({ name: "detail" });
  assert.strictEqual(manager.getActiveScope(), "detail", "Active scope is 'detail' after second route change");

  // The stack is [global, detail]; popping "detail" yields global. If the
  // handler merely stacked scopes, "main" would remain underneath.
  manager.popScope("detail");
  assert.strictEqual(
    manager.getActiveScope(),
    GLOBAL_SCOPE,
    "previous 'main' scope was replaced, not stacked under 'detail'",
  );
});

QUnit.test("Detach cleanup on destroy", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main");

  manager.destroy();

  assert.notOk(router.hasListeners("beforeRouteMatched"));
  assert.notOk(router.hasListeners("bypassed"));
  assert.throws(() => group.enableRouterIntegration(router), /destroyed/);
});

QUnit.test("Calling enableRouterIntegration twice replaces the previous router", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router1 = createRouter();
  const router2 = createRouter();

  group.enableRouterIntegration(router1);
  group.enableRouterIntegration(router2);
  assert.notOk(router1.hasListeners("beforeRouteMatched"));
  assert.notOk(router1.hasListeners("bypassed"));

  manager.pushScope("initial");
  router2.fireBeforeRouteMatched({ name: "newRoute" });
  assert.strictEqual(manager.getActiveScope(), "newRoute", "Second router is active");

  router1.fireBeforeRouteMatched({ name: "staleRoute" });
  assert.strictEqual(manager.getActiveScope(), "newRoute", "First router is detached");
});

QUnit.test("Route with empty/undefined name removes the route scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main");

  router.fireBeforeRouteMatched();
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Scope reset to global when route name is undefined");

  // Whitespace-only route name resets to global instead of throwing
  router.fireBeforeRouteMatched({ name: "main" });
  router.fireBeforeRouteMatched({ name: "   " });
  assert.strictEqual(
    manager.getActiveScope(),
    GLOBAL_SCOPE,
    "Scope reset to global when route name is whitespace-only",
  );

  // Padded route name is trimmed cleanly
  router.fireBeforeRouteMatched({ name: "  detail  " });
  assert.strictEqual(manager.getActiveScope(), "detail", "Padded route name is trimmed");
});

QUnit.test("destroyAll detaches router integration and releases the route scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main");

  group.destroyAll();
  assert.notOk(router.hasListeners("beforeRouteMatched"));
  assert.notOk(router.hasListeners("bypassed"));
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Route scope released when group is destroyed");
  router.fireBeforeRouteMatched({ name: "detail" });
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Router listener detached after group destroyed");
});

QUnit.test("A dialog scope pushed before a route change stays active until it is popped", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  manager.pushScope("confirmDialog");
  router.fireBeforeRouteMatched({ name: "detail" });

  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "detail", "confirmDialog"],
    "The route entry is replaced in place, below the dialog",
  );

  manager.popScope("confirmDialog");
  assert.strictEqual(manager.getActiveScope(), "detail", "Popping the dialog scope returns to the new route");
});

QUnit.test("A dialog's scoped hotkey keeps firing across a route change until its handle is released", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);
  let calls = 0;
  manager.register(
    "Escape",
    () => {
      calls++;
    },
    { scope: "confirmDialog" },
  );

  router.fireBeforeRouteMatched({ name: "main" });
  const dialogScope = manager.pushScope("confirmDialog");
  router.fireBeforeRouteMatched({ name: "detail" });

  fireKey("Escape");
  assert.strictEqual(calls, 1, "Fires after the route change");

  dialogScope.release();
  fireKey("Escape");
  assert.strictEqual(calls, 1, "Stops after release");
  assert.strictEqual(manager.getActiveScope(), "detail", "The route scope is active again");
});

QUnit.test("Bypassed route resets to global scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "integration" });
  assert.strictEqual(manager.getActiveScope(), "integration");

  router.fireBypassed();
  assert.strictEqual(
    manager.getActiveScope(),
    GLOBAL_SCOPE,
    "not-found target carries the global scope, not the previous route's",
  );
});

QUnit.test("destroyAll detaches the bypassed listener", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  group.enableRouterIntegration(router);

  group.destroyAll();
  manager.pushScope("manual");
  router.fireBypassed();
  assert.strictEqual(manager.getActiveScope(), "manual", "Scope unchanged after group destroyed");
});

QUnit.test("destroyAll from an earlier beforeRouteMatched listener keeps the stale route off the stack", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  let armed = false;
  router.attachBeforeRouteMatched(() => {
    if (armed) group.destroyAll();
  });
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "main"],
    "positive control: the real router drives the group",
  );

  armed = true;
  router.fireBeforeRouteMatched({ name: "old" });
  assert.ok(group.isDestroyed, "the earlier listener destroyed the group");
  assert.deepEqual(manager.getScopeStack(), [GLOBAL_SCOPE], "the snapshotted group listener did not push 'old'");
});

QUnit.test(
  "Manager destroy from an earlier beforeRouteMatched listener does not reach the destroyed manager",
  (assert) => {
    const manager = createHotkeyManager();
    const group = manager.createGroup();
    const router = createRouter();
    let armed = false;
    router.attachBeforeRouteMatched(() => {
      if (armed) manager.destroy();
    });
    group.enableRouterIntegration(router);

    router.fireBeforeRouteMatched({ name: "main" });
    assert.strictEqual(manager.getActiveScope(), "main", "positive control: the real router drives the group");

    armed = true;
    router.fireBeforeRouteMatched({ name: "old" });
    assert.ok(group.isDestroyed, "the manager finalized the group");
  },
);

QUnit.test("Switching routers from an earlier beforeRouteMatched listener ignores the old router's event", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router1 = createRouter();
  const router2 = createRouter();
  let armed = false;
  router1.attachBeforeRouteMatched(() => {
    if (armed) group.enableRouterIntegration(router2);
  });
  group.enableRouterIntegration(router1);

  router1.fireBeforeRouteMatched({ name: "main" });
  manager.pushScope("confirmDialog");
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "main", "confirmDialog"],
    "precondition: route under a dialog",
  );

  armed = true;
  router1.fireBeforeRouteMatched({ name: "old" });
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "main", "confirmDialog"],
    "the replaced router's in-flight event left the stack alone",
  );

  router2.fireBeforeRouteMatched({ name: "next" });
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "next", "confirmDialog"],
    "positive control: the new router replaces the route entry in place, below the dialog",
  );
});

QUnit.test("Re-attaching the same router from an earlier listener ignores the in-flight event once", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createRouter();
  let armed = false;
  router.attachBeforeRouteMatched(() => {
    if (armed) {
      armed = false;
      group.enableRouterIntegration(router);
    }
  });
  group.enableRouterIntegration(router);

  router.fireBeforeRouteMatched({ name: "main" });
  assert.strictEqual(manager.getActiveScope(), "main", "precondition");

  armed = true;
  router.fireBeforeRouteMatched({ name: "old" });
  assert.deepEqual(manager.getScopeStack(), [GLOBAL_SCOPE, "main"], "the superseded attachment's listener did nothing");

  router.fireBeforeRouteMatched({ name: "next" });
  assert.deepEqual(manager.getScopeStack(), [GLOBAL_SCOPE, "next"], "positive control: the new attachment routes");
});

QUnit.test("Switching routers from an earlier bypassed listener keeps the route scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router1 = createRouter();
  const router2 = createRouter();
  let armed = false;
  router1.attachBypassed(() => {
    if (armed) group.enableRouterIntegration(router2);
  });
  group.enableRouterIntegration(router1);

  router1.fireBeforeRouteMatched({ name: "main" });
  router1.fireBypassed();
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE],
    "positive control: the real router's bypass clears the route",
  );

  router1.fireBeforeRouteMatched({ name: "main" });
  armed = true;
  router1.fireBypassed();
  assert.deepEqual(
    manager.getScopeStack(),
    [GLOBAL_SCOPE, "main"],
    "the replaced router's in-flight bypass left the route",
  );

  router2.fireBeforeRouteMatched({ name: "next" });
  assert.deepEqual(manager.getScopeStack(), [GLOBAL_SCOPE, "next"], "positive control: the new router routes");
});

QUnit.test("a parsed route interrupts pending sequences only when the scope changes", async (assert) => {
  const manager = createHotkeyManager();
  const router = createRouter();
  manager.createGroup().enableRouterIntegration(router);
  const completed = sinon.spy();
  manager.register("G I", completed);

  const navigate = (hash: string) =>
    new Promise<void>((resolve) => {
      router.attachEventOnce("routeMatched", () => resolve());
      router.parse(hash);
    });

  fireKey("g");
  await navigate("main");
  fireKey("i");
  assert.ok(completed.notCalled, "the initial route cut off the global prefix");
  fireKey("g");
  await navigate("next");
  fireKey("i");
  assert.ok(completed.notCalled, "switching routes discarded the prefix");
  fireKey("g");
  router.fireBeforeRouteMatched({ name: "next" });
  fireKey("i");
  assert.ok(completed.calledOnce, "the same route preserves the pending sequence");
});
