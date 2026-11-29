/*
 * This suite proves the duck-typed half of `enableRouterIntegration`'s documented contract:
 * "A UI5 Router or any object with `attachBeforeRouteMatched` / `detachBeforeRouteMatched`".
 * The parameter is declared as the `Router` class, so exercising that promise means handing it
 * something deliberately not a Router - hence `MockRouter as unknown as Router` throughout. A
 * real Router is not a substitute: it would prove only the concrete path, and driving it needs
 * `fireBeforeRouteMatched`, which UI5 marks `@ui5-protected`.
 */
import type Router from "sap/ui/core/routing/Router";
import { GLOBAL_SCOPE } from "ui5/hotkeys/library";
import { createHotkeyManager, destroyHotkeyManager, fireKey } from "./test-helpers";

interface MockRouter {
  attachBeforeRouteMatched: (handler: (...args: any[]) => void, listener: object) => void;
  detachBeforeRouteMatched: (handler: (...args: any[]) => void, listener: object) => void;
  attachBypassed: (handler: (...args: any[]) => void, listener: object) => void;
  detachBypassed: (handler: (...args: any[]) => void, listener: object) => void;
  fireRouteMatched: (name: string) => void;
  fireRouteMatchedUndefined: () => void;
  fireBypassed: () => void;
}

function createMockRouter(): MockRouter {
  let _handler: ((...args: any[]) => void) | null = null;
  let _listener: object | null = null;
  let _bypassedHandler: ((...args: any[]) => void) | null = null;
  let _bypassedListener: object | null = null;
  return {
    attachBeforeRouteMatched(h: (...args: any[]) => void, l: object) {
      _handler = h;
      _listener = l;
    },
    detachBeforeRouteMatched(_h: (...args: any[]) => void, l: object) {
      if (_listener === l) {
        _handler = null;
        _listener = null;
      }
    },
    attachBypassed(h: (...args: any[]) => void, l: object) {
      _bypassedHandler = h;
      _bypassedListener = l;
    },
    detachBypassed(_h: (...args: any[]) => void, l: object) {
      if (_bypassedListener === l) {
        _bypassedHandler = null;
        _bypassedListener = null;
      }
    },
    fireBypassed() {
      _bypassedHandler?.call(_bypassedListener, {
        getParameter: (p: string) => (p === "hash" ? "#/bogus" : undefined),
      });
    },
    fireRouteMatched(name: string) {
      _handler?.call(_listener, {
        getParameter: (p: string) => (p === "name" ? name : undefined),
      });
    },
    fireRouteMatchedUndefined() {
      _handler?.call(_listener, {
        getParameter: () => undefined,
      });
    },
  };
}

QUnit.module("Router Integration", {
  beforeEach() {
    destroyHotkeyManager();
  },
  afterEach() {
    destroyHotkeyManager();
  },
});

QUnit.test("Route change pushes scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  assert.strictEqual(manager.getActiveScope(), "main", "Active scope is 'main' after route change");
});

QUnit.test("Route change replaces the previous route's scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  assert.strictEqual(manager.getActiveScope(), "main");

  router.fireRouteMatched("detail");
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
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  assert.strictEqual(manager.getActiveScope(), "main");

  manager.destroy();

  // A still-attached handler would push a scope on the destroyed manager and throw.
  router.fireRouteMatched("detail");
  assert.ok(true, "did not throw");
});

QUnit.test("Calling enableRouterIntegration twice replaces the previous router", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router1 = createMockRouter();
  const router2 = createMockRouter();

  group.enableRouterIntegration(router1 as unknown as Router);
  group.enableRouterIntegration(router2 as unknown as Router);

  manager.pushScope("initial");
  router2.fireRouteMatched("newRoute");
  assert.strictEqual(manager.getActiveScope(), "newRoute", "Second router is active");

  router1.fireRouteMatched("staleRoute");
  assert.strictEqual(manager.getActiveScope(), "newRoute", "First router is detached");
});

QUnit.test("Route with empty/undefined name removes the route scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  assert.strictEqual(manager.getActiveScope(), "main");

  // Fire route with undefined name
  router.fireRouteMatchedUndefined();
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Scope reset to global when route name is undefined");

  // Whitespace-only route name resets to global instead of throwing
  router.fireRouteMatched("main");
  router.fireRouteMatched("   ");
  assert.strictEqual(
    manager.getActiveScope(),
    GLOBAL_SCOPE,
    "Scope reset to global when route name is whitespace-only",
  );

  // Padded route name is trimmed cleanly
  router.fireRouteMatched("  detail  ");
  assert.strictEqual(manager.getActiveScope(), "detail", "Padded route name is trimmed");
});

QUnit.test("destroyAll detaches router integration and releases the route scope", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  assert.strictEqual(manager.getActiveScope(), "main");

  group.destroyAll();
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Route scope released when group is destroyed");
  router.fireRouteMatched("detail");
  assert.strictEqual(manager.getActiveScope(), GLOBAL_SCOPE, "Router listener detached after group destroyed");
});

QUnit.test("A dialog scope pushed before a route change stays active until it is popped", (assert) => {
  const manager = createHotkeyManager();
  const group = manager.createGroup();
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("main");
  manager.pushScope("confirmDialog");
  router.fireRouteMatched("detail");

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
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);
  let calls = 0;
  manager.register(
    "Escape",
    () => {
      calls++;
    },
    { scope: "confirmDialog" },
  );

  router.fireRouteMatched("main");
  const dialogScope = manager.pushScope("confirmDialog");
  router.fireRouteMatched("detail");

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
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  router.fireRouteMatched("integration");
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
  const router = createMockRouter();
  group.enableRouterIntegration(router as unknown as Router);

  group.destroyAll();
  manager.pushScope("manual");
  router.fireBypassed();
  assert.strictEqual(manager.getActiveScope(), "manual", "Scope unchanged after group destroyed");
});
