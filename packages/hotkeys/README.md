<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-hotkeys"><img src="https://img.shields.io/npm/v/ui5-lib-hotkeys.svg" alt="npm"></a>
  <a href="https://npmx.dev/package/ui5-lib-hotkeys"><img src="https://img.shields.io/npm/v/ui5-lib-hotkeys?label=npmx.dev&color=0a0a0a" alt="npmx"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.136%20LTS-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-hotkeys</h1>

> Part of the [ui5-keyboard](../../README.md) monorepo. Related packages include [ui5-lib-kiosk-keyboard](../kiosk-keyboard/README.md) and [kiosk-keyboard-webc](../kiosk-keyboard-webc/README.md).

Use `ui5.hotkeys` for shortcuts that span controls, follow a route, or need a runtime binding. For a single action with focus inside one view, start with [UI5 CommandExecution](#compared-to-sapuicorecommandexecution).

**Create one manager per app component.** Controllers share it and own their registrations. In the Fiori launchpad (FLP), the shell, UI5 commands and focused controls get the first chance to handle a key.

[Quick start](#quick-start) · [Migration](#upgrading-an-existing-app) · [Native priority](#native-shortcut-priority) · [API](#hotkeymanager) · [Troubleshooting](#troubleshooting)

## Features

- Scope shortcuts to a route, a dialog or a DOM target. Group them for cleanup in `onExit()`.
- Use `Mod` for Command on macOS and Control on Windows or Linux. Format a binding for display or record a new one.
- Register single combinations and [multi-key sequences](#sequences). Track held keys, suppress repeats and update options without rebinding.
- Keep typing, IME composition, Windows AltGr and native navigation available. [Validate](#validation) shortcuts for browser and SAP conflicts.

**Compatibility.** The supported minimum is UI5 1.136. The library uses OpenUI5 and probes already loaded SAPUI5 services in FLP. The [test matrix](../../docs/shared/TESTING.md) also covers older and newer runtimes. The demo sandbox uses SAPUI5 1.154.

## Installation

```bash
npm install ui5-lib-hotkeys
```

Your app provides UI5. The npm package includes prebuilt modules, a UI5 build manifest, TypeScript declarations and sources for editor navigation. UI5 Tooling can serve or build it without a transpiler.

Declare `ui5.hotkeys` under `sap.ui5.dependencies.libs` in your app's `manifest.json`.

```json
{
  "sap.ui5": {
    "dependencies": {
      "libs": {
        "ui5.hotkeys": {}
      }
    }
  }
}
```

Set `sap.ui5.dependencies.minUI5Version` to `1.136` or later.

### 1. Installed package + UI5 Tooling (default)

For TypeScript, add `ui5-lib-hotkeys` to the UI5 types your app already uses. An OpenUI5 app needs no SAPUI5 type package. An SAPUI5 app can keep `@sapui5/types` in place of `@openui5/types`. Both use the same public API without `paths` mappings.

```json
{
  "compilerOptions": {
    "types": ["@openui5/types", "ui5-lib-hotkeys"]
  }
}
```

To copy the library resources into your app's `dist/`, include the UI5 project name in `ui5.yaml`.

```yaml
builder:
  settings:
    includeDependency:
      - ui5.hotkeys
```

`ui5 serve` resolves the installed library without `includeDependency`. If a static site loads UI5 from a CDN, map the library namespace to the copied `resources/` directory.

```html
<script
  id="sap-ui-bootstrap"
  src="https://sdk.openui5.org/resources/sap-ui-core.js"
  data-sap-ui-resource-roots='{
    "my.app": "./",
    "ui5.hotkeys": "./resources/ui5/hotkeys/"
  }'
  data-sap-ui-on-init="module:sap/ui/core/ComponentSupport"
  data-sap-ui-async="true"
></script>
```

### 2. Workspace checkout + UI5 Tooling transpilation

When you work against the TypeScript source in this workspace, run `npm install` at the repository root. Enable dependency transpilation for both the build and the development server.

```yaml
builder:
  customTasks:
    - name: ui5-tooling-transpile-task
      afterTask: replaceVersion
      configuration:
        transpileDependencies: true
        transformTypeScript:
          allowDeclareFields: true
server:
  customMiddleware:
    - name: ui5-tooling-transpile-middleware
      afterMiddleware: compression
      configuration:
        transpileDependencies: true
        transformTypeScript:
          allowDeclareFields: true
```

Keep the app's `manifest.json` dependency. The `framework.libraries` list is for UI5 framework libraries. For a self-contained build also use `includeDependency` as shown above.

### 3. Static middleware escape hatch

To serve prebuilt resources outside UI5 Tooling's dependency graph, mount the package directly.

```bash
npm install -D ui5-middleware-servestatic
```

```yaml
server:
  customMiddleware:
    - name: ui5-middleware-servestatic
      afterMiddleware: compression
      mountPath: /resources/ui5/hotkeys/
      configuration:
        npmPackagePath: ui5-lib-hotkeys/resources/ui5/hotkeys
```

This middleware serves files during development. For deployment, use `includeDependency` or copy the resources into the app build. For lazy loading, set `"lazy": true` in the manifest and call `Lib.load()` before using the library.

## Quick Start

Create the manager in `Component.init()`. Give controllers access through `getHotkeyManager()`. The [demo component](../demo-app/webapp/Component.ts) and [detail controller](../demo-app/webapp/controller/Detail.controller.ts) show both sides.

### FLP Component Pattern

The same component works standalone and in FLP. Register the router integration once, before the first route matches. If your app has no router, omit the two router lines.

```ts
import UIComponent from "sap/ui/core/UIComponent";
import HotkeyManager from "ui5/hotkeys/HotkeyManager";

export default class Component extends UIComponent {
  static metadata = {
    manifest: "json",
    interfaces: ["sap.ui.core.IAsyncContentCreation"],
  };

  private manager: HotkeyManager | undefined;

  override init(): void {
    super.init();
    this.manager = new HotkeyManager({ component: this });
    const group = this.manager.createGroup();
    group.enableRouterIntegration(this.getRouter());
    this.getRouter().initialize();
  }

  getHotkeyManager(): HotkeyManager {
    if (!this.manager) throw new Error("Hotkeys are only available during the component lifetime.");
    return this.manager;
  }

  // UI5 keep-alive lifecycle hooks
  override onDeactivate(): void {
    this.manager?.setActive(false);
  }
  override onActivate(): void {
    this.manager?.setActive(true);
  }

  // Hosts using the FLP suspend/restore contract
  suspend(): void {
    this.manager?.setActive(false);
  }
  restore(): void {
    this.manager?.setActive(true);
  }

  override exit(): void {
    this.manager?.destroy();
    this.manager = undefined;
  }
}
```

A host can destroy the component on navigation or [keep it alive](https://help.sap.com/docs/ABAP_PLATFORM_NEW/a7b390faab1140c087b8926571e942b7/921e7e2e45494f9a87ae70624155fd7c.html). Forward the hooks your host calls. These hooks alone do not enable keep-alive. On exit, release the manager reference because the shell can retain the most recently closed component.

| Transition         | What happens                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------- |
| `setActive(false)` | Ignores input, cancels recording and clears held keys, pending sequences, timers and Escape focus history.     |
| `setActive(true)`  | Resumes with the same registrations, scopes and suspension guards. Repeated activation is safe.                |
| `destroy()`        | Detaches DOM and router listeners, finalizes groups and recorders, invalidates handles and releases callbacks. |

A [controller group](#registration-group) can now register `Mod+S` or `G I` on this manager. Use the route name as the scope and release the group in `onExit()`.

### Upgrading an existing app

1. **Identify the owner.** Pass `component: this` to the manager in your component. A manager with no owner in a detected launchpad logs a warning and ignores events, even for an override. Standalone `new HotkeyManager()` and `new HotkeyManager(Platform.Mac)` still work.
2. **Check for native bindings.** Ordinary shortcuts run at window bubble. Keep a UI5 command wired to its action once. Check any binding that used to intercept focus navigation, text editing or a shell shortcut.
3. **Handle app switches.** Connect the [lifecycle hooks](#flp-component-pattern) for retained apps. Add static-area dialogs as dependents of their view. Use `ownsEvent` for custom hosts that can identify their own roots and overlays.
4. **Review repeats and recording.** One-shot chords retain their cancellation settings on repeats. Tab cancels recording by default. Scope changes, suspension and starting a recording clear pending sequences.

### Native shortcut priority

The manager observes key state in capture. Ordinary bindings, sequences and recorders wait for window bubble. If a focused control, UI5 command or shell handler cancels the default action or stops propagation, the app leaves the key alone.

- **In FLP**, [launchpad shortcuts](https://help.sap.com/docs/ABAP_PLATFORM_NEW/a7b390faab1140c087b8926571e942b7/50b3da02a3184d509275bc84593a9502.html) include Alt+A/F/H/M/N/S, Ctrl+comma, Ctrl+F1, Ctrl+Shift+F and Command+Shift+F. The manager reserves these even when an iframe forwards a key without cancellation, the header is hidden or search is off. Ctrl+S is available in the app when unclaimed.
- **In every host**, Tab, Shift+Tab, F6, Shift+F6 and UI5 technical shortcuts stay available. Focused controls retain editing, activation and navigation keys. `ignoreInputs: false` and `suppressInPopups: false` only relax those individual filters.
- **On the document body**, FLP requires a visible, connected app root. The manager checks the current foreground app. If that service is unavailable, the app needs a focus or pointer interaction. A shell interaction blocks the fallback.

Use `overrideNative: true` only for an intentional collision. For example, an editor could take Alt+H while full screen and focused. Outside the editor the launchpad keeps its Home shortcut.

```ts
const binding = manager.register("Alt+H", () => editor.showHistory(), {
  scope: "editor",
  target: () => editor.getDomRef() ?? null,
  enabled: () => editor.isFullScreen(),
  overrideNative: true,
});
```

Only that chord runs at window capture. Keep `stopPropagation: true` to prevent delivery to document and control handlers. With `false`, both actions can run. Ownership, activation, guards, recording, composition and registration filters still apply. An override cannot undo an earlier listener or guarantee delivery of a browser or OS shortcut. Sequences reject this option. To change it, call `binding.unregister()` and register a new binding.

### Saving an edit

Use one Save handler for the button and the shortcut. For a simple string field, `<Input value="{draft>/text}" valueLiveUpdate="true" />` keeps the draft current while the field still has focus. Without live updates a bound model can still hold the previous value. The manager never synthesizes blur or a field-group event.

```ts
onSave(): void {
  const draft = this.readAndValidateDraft();
  if (draft) this.saveDraft(draft);
}

// During controller setup
this.group.register("Mod+S", () => this.onSave(), { scope: "edit" });
```

Run the same validation on `validateFieldGroup` where appropriate. For typed or asynchronous bindings, confirm parsing and validation succeeded before saving. Keep the previous committed value on error. The [integration controller](../demo-app/webapp/controller/Integration.controller.ts) and [view](../demo-app/webapp/view/Integration.view.xml) demonstrate the string case.

## API Stability

Use these entry points for application code.

```ts
import HotkeyManager from "ui5/hotkeys/HotkeyManager";
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";
import type HotkeyRecorder from "ui5/hotkeys/HotkeyRecorder";
import { formatForDisplay } from "ui5/hotkeys/format";
import { ConflictBehavior, GLOBAL_SCOPE, UnhandledReason } from "ui5/hotkeys/library";
import type {
  Hotkey,
  HotkeyManagerOptions,
  KeyboardDispatchGuard,
  KeyStateTrackerApi,
  ScopeHandle,
} from "ui5/hotkeys/types";
```

Create groups, recorders and the key state tracker through the manager. The `internal/` modules are private. The utility modules `parse`, `match`, `platform`, `validate` and `constants` can change outside the stable API.

## HotkeyManager

Use the [component's manager](#flp-component-pattern) in the examples below. The constructor accepts a `Platform` or a `HotkeyManagerOptions` object. Passing `Platform.Mac` is equivalent to passing `{ platform: Platform.Mac }`.

| Option              | Meaning                                                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform`          | Defaults to `detectPlatform()`. Drives `Mod` resolution and platform-specific guards.                                                                                                                                           |
| `component`         | Use this component's current root and owned UI5 controls, including dependents in the static area. A connected standalone root also accepts unfocused page keys. FLP checks the [foreground app](#flp-component-pattern) first. |
| `ownsEvent`         | A custom predicate for keyboard and focus events. Replaces `component` detection. Return `true` only for events from the app and its own overlays. An exception denies ownership.                                               |
| `isPopoverBlocking` | Return `false` only for a known nonblocking entry from `sap.m.InstanceManager.getOpenPopovers()`. Other results and exceptions keep suppression active. Dialogs always count as open.                                           |

The manager checks for `sap/ushell/Container` at construction without requesting it. A standalone host that has already loaded this module also gets FLP safeguards. Pass `component` or `ownsEvent` in that case. When several roots share a standalone window, supply `ownsEvent` or activate only the foreground manager.

| Method                                 | Description                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `register(hotkey, callback, options?)` | Register a shortcut or sequence (space-separated keys), returns a handle                             |
| `createGroup()`                        | Create a registration group for collective cleanup                                                   |
| `pushScope(scopeId)`                   | Push a scope onto the stack, returns a `ScopeHandle` (since 0.2.0)                                   |
| `popScope(scopeId)`                    | Remove the topmost entry with this ID, wherever it sits                                              |
| `getActiveScope()`                     | Get the current top-of-stack scope                                                                   |
| `getScopeStack()`                      | Get a snapshot of the full scope stack (bottom-to-top)                                               |
| `resetToGlobalScope()`                 | Pop all non-global scopes in one call                                                                |
| `getRegistrations()`                   | Get all active registrations (hotkeys and sequences)                                                 |
| `getRegistrationsForScope(scopeId)`    | Filter registrations by scope (hotkeys and sequences)                                                |
| `findRegistrations(predicate)`         | Find registrations matching a predicate function                                                     |
| `getPlatform()`                        | Get the detected platform                                                                            |
| `suspendDispatch(reason?)`             | Suspend dispatch, returns a guard handle                                                             |
| `isDispatchSuspended()`                | Whether any dispatch guard is held                                                                   |
| `setActive(active)`                    | Deactivate or reactivate a retained component without losing registrations                           |
| `isActive()`                           | Whether the manager is active and has not been destroyed. Individual events still require ownership. |
| `createRecorder(options)`              | Create a HotkeyRecorder instance                                                                     |
| `getKeyStateTracker()`                 | Access the held-key state tracker                                                                    |
| `setUnhandledHandler(callback)`        | Set callback for unhandled key events                                                                |
| `addGenericRootId(id)`                 | Register an element ID as a generic focus root                                                       |
| `removeGenericRootId(id)`              | Remove a previously registered generic root ID                                                       |
| `destroy()`                            | Detach listeners, finalize groups and release registrations                                          |

### Registration

```ts
manager.register("Mod+S", save);
manager.register("F5", refresh, {
  scope: "editor",
  description: "Refresh editor",
  enabled: () => !model.getProperty("/isLoading"),
});
```

The callback receives the `KeyboardEvent` and `HotkeyCallbackDetails`.

| Field          | Type           | Description                                                                   |
| -------------- | -------------- | ----------------------------------------------------------------------------- |
| `hotkey`       | `string`       | The hotkey string as registered (for a sequence, its steps joined by a space) |
| `parsedHotkey` | `ParsedHotkey` | The parsed key and modifier flags (for a sequence, those of its last step)    |
| `scope`        | `string`       | The scope of the registration that fired                                      |

Whitespace separates [sequence steps](#sequences). Use `"Ctrl+S"` for one chord and `"Ctrl+K Ctrl+S"` for two. `"Ctrl + S"` is invalid.

**Keyboard layouts.** Matching uses `event.key`. On German QWERTZ, `Mod+Z` follows the key labelled Z. On French AZERTY, the unshifted key that types `&` does not match `"1"`. The matcher also uses `event.code` when macOS Option changes a letter or Shift or Option changes a digit. For example, `Shift+4` can still match `$`.

### Registration Options

| Option             | Type                                         | Default        | Description                                                                                                 |
| ------------------ | -------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------- |
| `enabled`          | `boolean \| () => boolean`                   | `true`         | A matching candidate can run only when enabled.                                                             |
| `overrideNative`   | `boolean`                                    | `false`        | Check this single chord before the shell and UI5. Immutable once registered.                                |
| `preventDefault`   | `boolean`                                    | `true`         | Call `event.preventDefault()` on match                                                                      |
| `stopPropagation`  | `boolean`                                    | `true`         | Call `event.stopPropagation()` on match                                                                     |
| `ignoreInputs`     | `boolean \| "auto"`                          | `"auto"`       | In editable fields, auto allows Ctrl or Meta combinations and Escape. Native editing keys remain protected. |
| `scope`            | `string`                                     | `"__global__"` | Scope this hotkey belongs to. Use `GLOBAL_SCOPE` constant. Must be non-empty if provided.                   |
| `description`      | `string`                                     | `""`           | Human-readable description for cheatsheets                                                                  |
| `ignoreRepeat`     | `boolean`                                    | `true`         | Skip repeated callbacks while retaining cancellation and blocking lower-priority matches.                   |
| `suppressInPopups` | `boolean`                                    | `true`         | Suppress when a UI5 dialog or popover is open or the key comes from a menu.                                 |
| `conflictBehavior` | `ConflictBehavior`                           | `"warn"`       | How to handle duplicate registrations                                                                       |
| `target`           | `Element \| (() => Element \| null) \| null` | `null`         | Bind to a specific element instead of the document                                                          |
| `timeout`          | `number`                                     | `1000`         | Maximum interval between sequence steps, in milliseconds                                                    |
| `onPending`        | `SequencePendingCallback \| null`            | `null`         | Report intermediate sequence steps. Set to `null` to stop notifications.                                    |

### Registration Handle

```ts
const handle = manager.register("Mod+S", save, { description: "Save" });
handle.setOptions({ enabled: () => draft.isDirty(), description: "Save draft" });
// When the action goes away
handle.unregister();
```

Chords support live changes to `enabled`, `description`, `preventDefault`, `stopPropagation`, `ignoreInputs`, `ignoreRepeat`, `suppressInPopups` and `target`. See [sequences](#sequences) for their update rules. Changing `scope`, `conflictBehavior` or `overrideNative` requires a new registration.

After removal, `isActive` is false and `id`, `hotkey`, `scope`, `description` and `sequence` are still readable. Calling `unregister()` again is safe. Calling `setOptions()` throws.

### Registration Group

Create a group per controller instance. In this example `getTypedComponent()` is the [demo's typed owner accessor](../demo-app/webapp/controller/BaseController.ts). The component owns the manager and the route integration.

```ts
import type RegistrationGroup from "ui5/hotkeys/RegistrationGroup";

// In the controller
private group!: RegistrationGroup;

override onInit(): void {
  this.group = this.getTypedComponent().getHotkeyManager().createGroup();
  this.group.register("Mod+S", () => this.onSave(), { scope: "edit" });
}

override onExit(): void {
  this.group.destroyAll();
}
```

| Property / Method            | Description                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `register()`                 | Delegates to `manager.register()`, tracks handle                                        |
| `enableRouterIntegration(r)` | Attach router-based scope management to this group                                      |
| `getRegistrations()`         | Get this group's active registrations (hotkeys and sequences)                           |
| `destroyAll()`               | Unregister all tracked handles, detach router, and release its route scope (idempotent) |
| `size`                       | Number of currently active registrations                                                |
| `isDestroyed`                | Whether `destroyAll()` has been called                                                  |

Removing or replacing a binding also removes it from its group. Destroying a group leaves other groups intact. Component teardown destroys any remaining groups.

For a shortcut list, use `group.getRegistrations()` or the manager's `getRegistrations()`, `getRegistrationsForScope()` or `findRegistrations()`. Each returns read-only `HotkeyRegistrationInfo` snapshots. Keep `enabled` predicates cheap and free of side effects, as these methods also evaluate them.

| Field                                                                                     | Notes                                                                     |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `id`, `hotkey`, `normalizedHotkey`, `scope`, `description`                                | Identity and registration metadata                                        |
| `enabled`                                                                                 | Resolved to the current value (the `enabled` closure is evaluated)        |
| `preventDefault`, `stopPropagation`, `ignoreRepeat`, `suppressInPopups`, `overrideNative` | Resolved dispatch flags. Sequences always report `overrideNative: false`. |
| `ignoreInputs`                                                                            | `boolean \| "auto"`                                                       |
| `conflictBehavior`                                                                        | `ConflictBehavior`                                                        |
| `hasTarget`                                                                               | Whether a target is bound (flag only, not the DOM reference)              |
| `sequence`                                                                                | The sequence steps (`string[]`), or `null` for single-key hotkeys         |
| `timeout`                                                                                 | Sequence step timeout in ms, or `null` for single-key hotkeys             |

### Scope Management

The bottom scope is always `GLOBAL_SCOPE` (`"__global__"`). If the stack contains `global → detail → confirm`, the manager checks `confirm` and then global within each matching pass. `detail` becomes eligible again when the overlay closes. A stack change clears pending sequences and ends processing of the current key.

```ts
const editor = manager.pushScope("editor");
// When editing ends, even if another scope has since opened
editor.release();
```

- `pushScope` rejects an empty ID, the global scope or a duplicate of the current top.
- The returned `ScopeHandle` has `id`, `isActive` and an idempotent `release()`. It removes exactly its own entry, even under another scope.
- `popScope(id)` removes the topmost matching entry and warns if none exists. `resetToGlobalScope()` removes all entries above global.

### Router Integration

[Attach one component group](#flp-component-pattern) before the router initializes. The group replaces its own scope with the matched route name, leaving open dialogs above it. A `bypassed` event removes the route scope. Calling `enableRouterIntegration()` again replaces the previous attachment, even on the same router. `destroyAll()` detaches the listeners and releases the route scope.

#### Popup Overlay Pattern

Add the dialog to the view's dependents so events in the UI5 static area belong to the app. Register popup actions with `suppressInPopups: false`. Leave Escape and button activation to the dialog. Release the group and scope in `afterClose` so closing by Escape or navigation works too.

```ts
// Once, when creating the dialog
this.getView()!.addDependent(dialog);
dialog.attachAfterOpen(() => {
  const manager = this.getTypedComponent().getHotkeyManager();
  const scope = manager.pushScope("review");
  const group = manager.createGroup();
  group.register("Mod+S", () => this.saveReview(), {
    scope: scope.id,
    suppressInPopups: false,
  });
  dialog.attachEventOnce("afterClose", () => {
    group.destroyAll();
    scope.release();
  });
});
```

#### Nonblocking feedback

`MessageToast.show()` can add a popup to `sap.m.InstanceManager`. If this blocks the next shortcut, exempt only the popups created by your own feedback call. The [demo component](../demo-app/webapp/Component.ts) stores new `sap.ui.core.Popup` entries in a `WeakSet` and uses `isPopoverBlocking` to exclude them. An unknown popover, an open dialog or a key inside a menu still counts as a popup.

### Unhandled Key Callback

Use `setUnhandledHandler()` to diagnose an unclaimed app key. Native reservations, foreign events, composition and keys consumed before window bubble never reach this hook.

```ts
manager.setUnhandledHandler(({ reason, skippedRegistration }) => {
  if (reason === UnhandledReason.Disabled) {
    showDisabledHint(skippedRegistration?.description);
  }
});
```

Pass `null` to remove the handler. Reasons include `NoMatch`, `Disabled`, `InputSuppressed`, `PopupSuppressed`, `RepeatIgnored`, `TargetMismatch` and `Suspended`. If matching evaluated `enabled`, the diagnostic uses that result. The handler receives an `UnhandledContext`.

| Field                 | Type                     | Description                                                |
| --------------------- | ------------------------ | ---------------------------------------------------------- |
| `event`               | `KeyboardEvent`          | The event that was not handled                             |
| `reason`              | `UnhandledReason`        | Why it was not handled                                     |
| `activeScope`         | `string`                 | The top of the scope stack when the event arrived          |
| `isInput`             | `boolean`                | Whether the event target was an editable field             |
| `isPopupOpen`         | `boolean`                | Whether a UI5 dialog or popover was open                   |
| `skippedRegistration` | `HotkeyRegistrationInfo` | Skipped registration, absent for `NoMatch` and `Suspended` |

### Target Elements

Use a callback to resolve a UI5 control after each re-render. Returning `null` skips that binding. Passing `target: null` in the options removes targeting altogether.

```ts
manager.register("Mod+S", () => this.savePanel(), {
  scope: "editor",
  target: () => this.byId("editorPanel")?.getDomRef() ?? null,
});
```

Within each phase, the manager checks targeted bindings before untargeted ones. Each pass checks the active scope before global. Within one scope the innermost matching element on the event path wins. A targeted handler with `stopPropagation: false` can also allow an untargeted action.

If Escape lands on the document body or a UIArea after focus moves, the manager can reuse a connected target for up to 1,200 ms. A related blur permits one fallback even after a long editing session. Use `addGenericRootId` and `removeGenericRootId` for custom page roots.

### Suspend Guard

`suspendDispatch(reason?)` clears pending sequences and pauses chords and sequences until every guard is released. Recording, key tracking and native shortcuts continue. `guard.isActive` reports whether a guard is held. Releasing it twice is safe.

### Asynchronous actions

Handlers start synchronously. The manager applies browser cancellation immediately and logs thrown errors and rejected promises through `sap/base/Log`. It never waits for a promise before handling the next key. Keep `enabled`, `ownsEvent`, `target` and `isPopoverBlocking` synchronous. A promise cannot enable a binding, establish ownership, select a target or exempt a popover.

Use `enabled` to disable just one pending action. If an operation needs to pause all app shortcuts, release the guard in `finally`. Tie the request to its owner's lifetime.

```ts
// In the controller
private readonly requests = new AbortController();

async refresh(): Promise<void> {
  const { signal } = this.requests;
  const guard = this.getTypedComponent().getHotkeyManager().suspendDispatch("refresh");
  try {
    const response = await fetch("api/items", { signal });
    if (!response.ok) throw new Error(response.statusText);
    const items = await response.json();
    if (!signal.aborted) this.showItems(items);
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    guard.release();
  }
}

override onExit(): void {
  this.requests.abort();
  this.group.destroyAll();
}
```

Register with `this.group.register("F5", () => this.refresh())` so the promise reaches the manager. Destroying a manager aborts its own DOM listeners. Application code owns any in-flight requests.

## Sequences

Separate chords with spaces. `G I` means G followed by I. A held key never starts or advances a sequence.

```ts
group.register("G I", () => router.navTo("inbox"), {
  description: "Go to inbox",
  timeout: 1000,
  onPending: ({ nextKey }) => showHint(nextKey),
});
```

- A step must arrive **before** its deadline. The default interval is 1,000 ms. Use a finite, positive `timeout`.
- `scope`, `enabled`, `ignoreInputs` and `suppressInPopups` apply to every step. Only the completing key uses `preventDefault` and `stopPropagation`. When multiple sequences complete together, the active scope wins over global.
- `onPending` reports `sequence`, `completedSteps`, `totalSteps` and `nextKey` after each intermediate match. Use `setOptions({ onPending: null })` to stop notifications.
- `setOptions` also accepts `description`, `timeout`, `enabled`, `ignoreInputs`, `suppressInPopups`, `preventDefault` and `stopPropagation`. Disabling a sequence clears its progress.
- `overrideNative: true` throws. `target`, `ignoreRepeat` and `conflictBehavior` have no effect on sequences. Registering a target logs a warning.

See [sequence matching](../../docs/hotkeys/SEQUENCES.md) for shared prefixes, overlap and cancellation.

## KeyStateTracker

Use `manager.getKeyStateTracker()` to inspect held keys. The manager owns the tracker. Clear a controller's change callback when the controller exits.

```ts
const tracker = manager.getKeyStateTracker();
tracker.setChangeCallback((keys) => model.setProperty("/heldKeys", keys));
const extendSelection = tracker.isKeyHeld("Shift");
```

`getHeldKeys()` returns the current keys. The tracker clears held keys on blur, page hiding and deactivation. It reconciles modifier flags on trusted events. On macOS, releasing a modifier clears non-modifiers whose keyup may have been lost. The callback runs at most once per key event. Use `setChangeCallback(null)` to detach it.

## HotkeyRecorder

Create one recorder for the settings view. Call `start()` for each shortcut. To record Enter or Space, first move focus from the Record button to a non-editable recording area that leaves those keys free.

```ts
const recorder = manager.createRecorder({
  onRecord: (hotkey) => model.setProperty("/shortcut", hotkey),
  onCancel: () => showHint("Recording cancelled"),
});
```

| Input                                                                          | Result                                                                           |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Fresh, unclaimed chord, including modified Escape                              | Stops and calls `onRecord(hotkey)`. Held repeats cannot trigger the new binding. |
| Enter or Space on a button, or an arrow key in a toolbar                       | The focused control keeps the key. Recording continues.                          |
| Unmodified Backspace or Delete                                                 | Stops and calls `onRecord("")`.                                                  |
| Escape, Tab or Shift+Tab                                                       | Cancels and leaves the native action available.                                  |
| Typing in another field, composition, modifiers, repeats or reserved shortcuts | No binding is recorded.                                                          |

Only one recorder can listen per manager. Starting another replaces it. Leaving the app, blurring the window or deactivating cancels the session. Use `isRecording` to check the session, `stop()` for a silent stop and `cancel()` to call `onCancel`. Call `destroy()` on view exit. A destroyed recorder reports `isDestroyed` and cannot restart.

Use `recordTab: true` only on a dedicated capture control with another way to exit. This permits recording an unclaimed Tab or Shift+Tab outside editable fields. The resulting binding still respects native focus navigation. See the [detail controller](../demo-app/webapp/controller/Detail.controller.ts).

## Validation

Use `validateHotkey` to check a chord or a space-separated sequence before saving a user preference. The result includes `valid`, `normalizedHotkey` on success, `warnings` and `errors`. The [validation module](#api-stability) also exports `checkHotkey` for a boolean result and `assertValidHotkey` to normalize or throw.

```ts
import { validateHotkey } from "ui5/hotkeys/validate";
import { Platform } from "ui5/hotkeys/library";

const result = validateHotkey("Mod+S", Platform.Windows);
// Valid, normalized to "Control+S", with a Fiori Save conflict warning.
```

`register()` logs browser and SAP conflict warnings for single chords. A warning about a common action such as Save does not prohibit registration. The [native priority rules](#native-shortcut-priority) decide whether an app may handle a particular event. Sequence registration parses each step without running the single-chord warning checks.

Use `validateHotkey("G I")` to check each step explicitly.

| Input          | `validateHotkey().errors`                                         |
| -------------- | ----------------------------------------------------------------- |
| `""`           | `Hotkey string must not be empty`                                 |
| `"Ctrl"`       | `Invalid hotkey "Ctrl": no non-modifier key found`                |
| `"Ctrl+Shift"` | `Invalid hotkey "Ctrl+Shift": no non-modifier key found`          |
| `"Ctrl+S+X"`   | `Invalid hotkey "Ctrl+S+X": unexpected segment "X" after key "S"` |

An unknown key such as `"Ctrl+Foo"` produces a warning. A missing key or an extra segment is an error.

## Utility Functions

### Parsing & Normalization

```ts
import { parseHotkey, normalizeHotkey, keyboardEventToHotkey, convertToModFormat } from "ui5/hotkeys/parse";
import { Platform } from "ui5/hotkeys/library";

// Parse a hotkey string into components
const parsed = parseHotkey("Mod+Shift+S", Platform.Mac);
// { key: "S", ctrl: false, shift: true, alt: false, meta: true, modifiers: ["Shift", "Meta"] }

// Normalize to canonical form
normalizeHotkey("cmd+shift+s", Platform.Mac); // "Shift+Meta+S"
normalizeHotkey("Mod+S", Platform.Windows); // "Control+S"

// Convert a KeyboardEvent to a hotkey string
document.addEventListener("keydown", (event) => {
  const hotkey = keyboardEventToHotkey(event); // "Control+Shift+S" or null for modifier-only
});

// Convert platform-specific to cross-platform "Mod" format
convertToModFormat("Control+S", Platform.Windows); // "Mod+S"
convertToModFormat("Meta+S", Platform.Mac); // "Mod+S"
```

### Display Formatting

```ts
import { formatForDisplay } from "ui5/hotkeys/format";
import { Platform } from "ui5/hotkeys/library";

// macOS: uses symbols without separators
formatForDisplay("Mod+Shift+S", Platform.Mac); // "⇧⌘S"
formatForDisplay("Mod+K Mod+S", Platform.Mac); // "⌘K ⌘S"

// Windows/Linux: uses text labels with "+"
formatForDisplay("Mod+Shift+S", Platform.Windows); // "Ctrl+Shift+S"
formatForDisplay("Mod+K Mod+S", Platform.Windows); // "Ctrl+K Ctrl+S"
formatForDisplay("Meta+K", Platform.Windows); // "Win+K" (Meta renders as "Win" on Windows/Linux)
```

### Event Matching

```ts
import { matchesKeyboardEvent } from "ui5/hotkeys/match";
import { parseHotkey } from "ui5/hotkeys/parse";

const parsed = parseHotkey("Ctrl+S");
function isSave(event: KeyboardEvent): boolean {
  return matchesKeyboardEvent(event, parsed);
}
```

### Platform Detection

```ts
import { detectPlatform, resolveModifier } from "ui5/hotkeys/platform";
import { Platform } from "ui5/hotkeys/library";

detectPlatform(); // Platform.Mac, Platform.Windows, or Platform.Linux

resolveModifier("Mod", Platform.Mac); // "Meta"
resolveModifier("Mod", Platform.Windows); // "Control"
resolveModifier("Shift"); // "Shift" (non-Mod modifiers pass through)
```

## Library Enums & Constants

Import `ConflictBehavior`, `UnhandledReason`, `Platform` and `GLOBAL_SCOPE` from `ui5/hotkeys/library`. UI5 registers the three string enums via `DataType.registerEnum`. Platforms are `Mac`, `Windows` and `Linux`.

### ConflictBehavior Examples

Conflicts are checked by normalized chord, scope and static target, including an untargeted binding. Target callbacks resolve at dispatch time, so registration skips the conflict check for them. The policy also applies when moving a chord to another target.

| Policy           | On a duplicate                                           |
| ---------------- | -------------------------------------------------------- |
| `Warn` (default) | Keep both and log a warning.                             |
| `Error`          | Throw before changing the existing binding.              |
| `Replace`        | Unregister all conflicts, including their group handles. |
| `Allow`          | Keep both silently.                                      |

```ts
const original = manager.register("Mod+S", save);
manager.register("Mod+S", saveDraft, { conflictBehavior: ConflictBehavior.Replace });
// original.isActive is now false.
```

When both remain, the manager checks `overrideNative: true` bindings before ordinary bindings. Within each pass, the first eligible registration wins. `Replace` only affects this manager's bindings. It cannot change [native priority](#native-shortcut-priority).

## Type-safe Hotkey Strings

Use `Hotkey` from `ui5/hotkeys/types` for editor suggestions. It also accepts arbitrary strings, so [validate user input](#validation) at runtime.

## Further Reading

- [Architecture and matching order](../../docs/hotkeys/ARCHITECTURE.md)
- [TanStack Hotkeys v1 comparison](../../docs/hotkeys/TANSTACK-HOTKEYS-V1.md)
- [UI5 keyboard events](../../docs/shared/UI5-EVENT-HANDLING-DEEP-DIVE.md)
- [Glossary](../../docs/GLOSSARY.md)

## Troubleshooting

| Symptom                            | Check                                                                                                                                        |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing fires in FLP               | Check `component` or `ownsEvent`, `manager.isActive()` and the foreground application. Check the [reserved keys](#native-shortcut-priority). |
| Keys stop working after navigation | Check `getActiveScope()` against the route name. Inspect open popups, `isDispatchSuspended()` and any recording session.                     |
| A key works outside a field only   | Check [native editing keys](#native-shortcut-priority) first, then `ignoreInputs` and the [unhandled reason](#unhandled-key-callback).       |
| The wrong handler fires            | Inspect `getRegistrations()` for overrides, [target order](#target-elements) and duplicate registrations.                                    |
| An enabled action is skipped       | Check `sap/base/Log` for predicate errors. Read async state into a model before the key arrives.                                             |
| AltGr triggers a shortcut          | Verify `manager.getPlatform()` on Windows and check whether the keyboard reports `AltGraph` or right Alt.                                    |

## Compared to `sap.ui.core.CommandExecution`

For an action on one focused view, prefer [`sap.ui.core.CommandExecution`](https://ui5.sap.com/#/api/sap.ui.core.CommandExecution). Declare the command in the component manifest, add the execution as a dependent of the scope control and connect the button with `cmd:`. The underlying `Shortcut` and `ShortcutHelper` modules are private.

```json
{
  "sap.ui5": {
    "commands": {
      "Save": { "shortcut": "Ctrl+S" }
    }
  }
}
```

```xml
<Page>
  <dependents>
    <core:CommandExecution command="Save" execute=".onSave" enabled="{/isDirty}" />
  </dependents>
  <headerContent>
    <Button text="Save" press="cmd:Save" />
  </headerContent>
</Page>
```

### How it dispatches

In OpenUI5 1.136.18, `CommandExecution` installs a keydown delegate on the scope control. [Focus must be inside it](https://github.com/UI5/openui5/issues/2788). Lookup walks the parent chain. An invisible command lets an ancestor handle the event, while a disabled command blocks fallback. A busy or blocked scope and an event already marked by a control also affect dispatch.

UI5 cancels the matched key, moves focus into the static area, restores the previous focus and then invokes the action. That delay gives an input time to commit a change and UI5 a chance to trigger `validateFieldGroup`. A manager callback starts during keydown. See [saving an edit](#saving-an-edit) before switching a form shortcut.

### Feature grid

| Aspect                        | `CommandExecution`                                             | ui5-lib-hotkeys                                                                           |
| ----------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Focus requirement             | Focus must be inside the scope control                         | App-owned events in FLP. Standalone supports focus-free keys.                             |
| Scoping model                 | `dependents` + parent chain traversal                          | Named LIFO scope stack + two-pass matching                                                |
| Registration                  | Manifest command and dependent execution                       | Runtime `register()`, live `handle.setOptions()`                                          |
| Owner component               | Required for manifest commands                                 | FLP requires `component` or `ownsEvent`                                                   |
| Key vocabulary                | `Ctrl`/`Shift`/`Alt` + a fixed key list ending at `F12`        | Adds `Mod`/`Meta`/`Cmd`/`Option`, `F1`-`F24`                                              |
| Cross-platform modifier       | `Ctrl` maps to `Cmd` on macOS                                  | Explicit `Mod`, with `Ctrl` and `Meta` still literal                                      |
| Sequences                     | Not supported                                                  | `"G E"` with configurable timeout                                                         |
| Handler timing                | Async, after a blur/refocus round-trip through the static area | Synchronous inside the keydown handler                                                    |
| `preventDefault`              | Always applied                                                 | Per registration (`preventDefault`, `stopPropagation`)                                    |
| Duplicate shortcut            | Throws on the same scope control                               | `Warn`, `Error`, `Replace` or `Allow`                                                     |
| Reserved combinations         | Rejects combinations reserved by UI5 or the browser            | Defers to native handlers and reserved keys by default. Also reports validation warnings. |
| Text-field suppression        | Arrow keys inside `input`/`textarea` only                      | `ignoreInputs: "auto" \| boolean`                                                         |
| Dialog awareness              | None                                                           | `suppressInPopups` via lazy `sap.m.InstanceManager`                                       |
| Key repeat                    | No guard                                                       | `ignoreRepeat: true` by default                                                           |
| Router integration            | None                                                           | `enableRouterIntegration()`                                                               |
| AltGr guard                   | Yes                                                            | Yes                                                                                       |
| Hints and `aria-keyshortcuts` | Supported on `sap.m.Button`, `SplitButton` and `ListItemBase`  | App provides hints and accessibility metadata. `formatForDisplay()` supplies a label.     |
| Flexibility customizing       | Commands are mergeable via `sap.ui.commands` customizing       | None                                                                                      |

### Choosing between the two

Use `CommandExecution` for a view action with a native hint or a key that app variants should customize. Bind the execution and the button to the same enabled state. Use the manager for runtime bindings, sequences, route scopes or app-wide actions spanning controls.

Both can coexist. By default a matching command handles the event before the app shortcut. The explicit [override](#native-shortcut-priority) reverses priority for one chord. Test the chosen shortcuts with the browsers, operating systems and layouts you support.

## When NOT to Use This Library

Use the native interaction for these cases.

| Scenario                                 | Use                                                             |
| ---------------------------------------- | --------------------------------------------------------------- |
| Single-control keyboard handling         | Pseudo events (`onsapenter`, `onsapescape`, `addEventDelegate`) |
| Fiori Elements standard actions          | Built-in shortcuts (Ctrl+S, Ctrl+E, etc.)                       |
| List/table arrow key navigation          | `sap.ui.core.delegate.ItemNavigation`                           |
| F6 group navigation                      | `data-sap-ui-fastnavgroup` attribute                            |
| Simple view-scoped with guaranteed focus | `sap.ui.core.CommandExecution` in manifest.json                 |

## License

[MIT](../../LICENSE)
