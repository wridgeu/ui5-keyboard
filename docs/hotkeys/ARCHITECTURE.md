# Architecture

[`HotkeyManager`](../../packages/hotkeys/src/HotkeyManager.ts) owns the registrations and scope stack for one application component. [`EventDispatcher`](../../packages/hotkeys/src/internal/event-dispatcher.ts) owns the DOM listeners, focus and key state, dispatch guards and recorders. Both share the component's lifetime. Controllers create shorter-lived [registration groups](../../packages/hotkeys/README.md#registration-group).

## UI5 Integration

The library initializes with `Lib.init({ apiVersion: 2, … })` and depends only on `sap.ui.core`. The manager extends `sap.ui.base.Object` for metadata and destruction. The single-name form of `sap.ui.require` checks for already loaded `sap.m` and `sap.ushell` modules.

[Event ownership](../../packages/hotkeys/src/internal/event-ownership.ts) uses the official `Container` and `AppLifeCycle` types. Only the `sap.ushell` declarations from `@sapui5/types` are in scope alongside OpenUI5 during development. The [package check](../../tools/check-package-smoke.mjs) compiles the published declarations with OpenUI5 alone. The [public API](../../packages/hotkeys/README.md#api-stability) accepts a `UIComponent`.

### Instance Lifecycle

A `UIComponent` creates one `HotkeyManager` in `init()`. Pass `{ component: this }`, attach the group's router integration, then initialize the router. Controllers obtain the manager from their owner and dispose their own groups. Component exit calls `destroy()` and clears the component's reference to the manager. Destruction detaches DOM listeners, releases the host references, destroys recorders, invalidates guards, finalizes groups and clears registrations.

A retained component forwards deactivation to `setActive(false)` and restoration to `setActive(true)`. An inactive manager ignores keyboard and focus events. It retains scopes, registrations and dispatch guards. See the [FLP component example](../../packages/hotkeys/README.md#flp-component-pattern).

## Event Handling

### Listener Setup

One `AbortController` covers the manager's listeners. Window capture sees `keydown` and `keyup`. Ordinary commands run at window bubble. The document supplies `focusin` and `focusout` in capture and `visibilitychange`. Window blur clears transient state. In FLP, the component policy also observes `pointerdown` so a click on non-focusable shell content can change ownership. Deactivation pauses processing. Destruction calls `abort()` once, including for the focus listeners.

### Dispatch Pipeline

1. **Check activation and ownership.** Reject foreign events before tracking, recording, matching or diagnostics. On loss of ownership, blur, a hidden document or deactivation, drop held keys, recording, focus history and sequence progress.
2. **Observe keydown in capture.** Snapshot the chord and sequence revisions before updating held keys. Ignore composition, bare modifiers, dead keys and Windows AltGr. Respect an already cancelled event. Plain Escape can end a recording without cancelling the native event.
3. **Check explicit overrides.** Only single chords registered with `overrideNative: true` compete here. A match ends this manager's processing for the press. The default `stopPropagation: true` prevents it reaching document and UI5 handlers. Otherwise the event proceeds normally. Always yield unclaimed reserved keys.
4. **Let the shell, UI5 and the focused control act.** An event stopped before window bubble cannot invoke the app. A prevented event or a protected widget key also ends dispatch. When a native listener stops a key before it bubbles, the next capture discards the previous incomplete press before matching.
5. **Record or suspend.** The active recorder gets first use of an eligible, unclaimed key. A dispatch guard blocks shortcut and sequence callbacks and can emit `UnhandledReason.Suspended`.
6. **Match ordinary shortcuts, then sequences.** Use the two passes below. A sequence can share a key with an ordinary chord. A scope, activation or popup change during the callback ends the press. Only an unclaimed app key reaches the normal unhandled callback.

A `WeakMap` associates each observed event with its capture snapshot. The dispatcher keeps a `WeakRef` to the current snapshot so a stopped event cannot keep a detached target alive through the manager. The next press still interrupts an unfinished sequence.

A new registration or an update increments the corresponding revision, so it cannot take effect on the key that installed it. Matching rechecks eligibility after a target or enabled predicate returns. Each action receives its own copy of the parsed shortcut and modifiers.

### Callbacks and promises

Chord and sequence dispatch share the event, active scope, input classification and popup state. When an unhandled handler is installed, dispatch records the most specific skip reason and reuses an enabled result already obtained for that candidate.

Action callbacks run synchronously. [Callback handling](../../packages/hotkeys/src/internal/callbacks.ts) observes a returned promise with `Promise.resolve` and logs rejections through `sap/base/Log`. The rejection handler needs only the operation name and log component. The dispatcher never awaits work during browser cancellation. A promise returned by a decision callback cannot grant ownership, enable a shortcut, match a target or exempt a popover. [Application requests](../../packages/hotkeys/README.md#asynchronous-actions) have their own cancellation lifetime.

### Suspend Guard

`suspendDispatch(reason?)` immediately clears sequence progress. Every outstanding guard must be released to resume dispatch. Guards leave held-key tracking and recording active. Use `setActive(false)` when an app leaves the foreground. A guard acquired during a callback also interrupts that press, even if released immediately.

### Per-registration Guards

A candidate must be active, unchanged since capture, in the correct phase and scope, and enabled. Input and popup policies apply before it can win. For `ignoreRepeat: true` the winning chord still applies its cancellation flags on held repeats, so the browser or a lower-priority binding cannot take over. Its callback runs once. Sequences ignore repeated keydowns.

### Two-Pass Matching

[`HotkeyMatcher`](../../packages/hotkeys/src/internal/hotkey-matcher.ts) checks these candidates in order in each phase.

1. Targeted registrations in the active scope, then global. Within one scope walk the event path from the inside out. At a node check direct element registrations, same-ID fallbacks and then callback targets.
2. Untargeted registrations in the active scope, then global. Skip this pass when a targeted match stops propagation or owns an ignored repeat.

A target in global scope can therefore outrank an untargeted action in the active scope. The global scope is visited once per pass even when it is on top.

### Target resolution and rerendering

[`RegistrationStore`](../../packages/hotkeys/src/internal/registration-store.ts) indexes static targets by object and by the element ID at registration. A replacement node with the same ID can match after a UI5 render. An element without an ID matches by identity only. Changing an element ID in place does not update the index. Retargeting or unregistering removes the old index entry.

For frequently re-rendered controls prefer `target: () => control.getDomRef() ?? null`. A callback returning `null` skips its binding for that press. A literal `target: null` removes targeting.

[`FocusFallbackTracker`](../../packages/hotkeys/src/internal/FocusFallbackTracker.ts) reads `composedPath()` and follows the active element through open shadow roots. For Escape on a generic root, it can reuse a recent, connected focus target. A related blur permits one fallback within 1,200 ms even after a long editing session. Samples use `WeakRef` and `performance.now()`. Both phases reuse the resolved path. The path never establishes event ownership.

## Scope Stack

Only the top entry and `GLOBAL_SCOPE` participate. `pushScope` returns a handle to an individual entry. `release()` removes that entry even when other entries have since been pushed above it. `popScope(id)` removes the last matching entry. `resetToGlobalScope()` clears everything above global. A stack change interrupts the current press and resets pending sequences.

### Router Integration

[`RegistrationGroup`](../../packages/hotkeys/src/RegistrationGroup.ts) attaches to the UI5 router's `beforeRouteMatched` and `bypassed` events. It replaces its own entry in place, preserving any manually pushed overlays above it. A bypass releases the route entry. Without a router, callers manage their own scopes.

The handlers check the identity of the current attachment. UI5 can copy listeners before another listener detaches the group or replaces the router. A stale copy must leave the new scope alone. Group destruction detaches both listeners and releases the route entry.

## Registration lifetime

Chords and sequences share [option updates](../../packages/hotkeys/src/internal/registration-options.ts) and [handle cleanup](../../packages/hotkeys/src/internal/registration-handle.ts). Target changes go through conflict resolution and reindexing. A sequence timeout is validated before updating the registration.

A `WeakMap` links each group-owned handle to its group's set. Unregistering, replacing a conflict or destroying the manager removes the handle from that set immediately and drops its live actions. A retained handle can still report metadata without retaining the callback, target or manager. Released scopes and guards also drop their owner. Destroyed recorders release their callbacks.

## Hotkey Parsing

### Input Format

Use `+` between modifiers and the action key.

```
"Mod+S"           -> platform-aware save
"Ctrl+Shift+K"    -> explicit modifiers
"F5"              -> single key, no modifiers
"Ctrl++"          -> Ctrl and the literal "+" key
"Escape"          -> single key
```

`register()` and `validateHotkey()` both use `parseSequenceSteps()`. Whitespace separates sequence steps. `"Ctrl+K Ctrl+S"` has two valid steps. `"Ctrl + S"` is invalid because the first step, `Ctrl`, has no action key.

### Modifier Normalization

| Input                    | Canonical                                       |
| ------------------------ | ----------------------------------------------- |
| `Ctrl`, `Control`        | `Control`                                       |
| `Cmd`, `Command`, `Meta` | `Meta`                                          |
| `Option`, `option`       | `Alt`                                           |
| `Mod`                    | `Meta` on macOS, `Control` on Windows and Linux |

### Key Normalization

| Input                         | Normalized                                        |
| ----------------------------- | ------------------------------------------------- |
| `Esc`                         | `Escape`                                          |
| `Return`                      | `Enter`                                           |
| `Del`                         | `Delete`                                          |
| `Up`, `Down`, `Left`, `Right` | `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` |
| `f5`                          | `F5` (function keys are uppercased)               |
| `a`                           | `A` (single letters are uppercased)               |

The canonical output format places modifiers in a fixed order (Control, Alt, Shift, Meta) followed by the key.

## KeyboardEvent Matching

[`matchesKeyboardEvent`](../../packages/hotkeys/src/internal/match.ts) requires all four modifier flags to match. It compares single characters case-insensitively and normalized special keys exactly. `event.key` supplies the primary candidate.

| Additional candidate from `event.code` | Condition                      | Example                                    |
| -------------------------------------- | ------------------------------ | ------------------------------------------ |
| `KeyA` through `KeyZ`                  | The primary key is outside A–Z | Option+D producing `∂` can match `Alt+D`.  |
| `Digit0` through `Digit9`              | Shift or Alt is held           | Shift+4 producing `$` can match `Shift+4`. |

These conditions keep QWERTZ `KeyZ` typing `y` from also matching Z and unshifted AZERTY `Digit1` typing `&` from matching 1. The [native reservation check](../../packages/hotkeys/src/internal/native-keys.ts) additionally accounts for the numeric key codes used by the launchpad.

## Input Element Detection

The [input check](../../packages/hotkeys/src/internal/dom.ts) includes editable text, number, date and time inputs, editable text areas, selects, inherited `contentEditable` and descendants of ARIA text boxes, search boxes and combo boxes.

Read-only fields and button-like inputs do not accept ordinary typed text. The focused-control check still protects text selection, copy, navigation, value help and native activation. For open shadow roots the dispatcher uses the original composed path.

With `ignoreInputs: "auto"`, Ctrl or Meta combinations and Escape can match in fields when still unclaimed. Single keys and Alt- or Shift-only combinations are suppressed in fields.

## Popup Suppression

`suppressInPopups` defaults to `true`. A menu on the event's composed path counts as a popup. On OpenUI5 1.136, `sap.m.Menu` uses a unified menu that does not register with `sap.m.InstanceManager`. Checking `role="menu"` protects the focused menu without disabling app actions elsewhere. The library also probes `sap/m/InstanceManager` synchronously through `sap.ui.require(name)` when needed. This lookup never loads `sap.m`.

An open dialog always counts. The default for popovers uses `hasOpenPopover()`. A manager with an `isPopoverBlocking` policy inspects `getOpenPopovers()` instead. Only an explicit `false` exempts an entry. An exception leaves suppression active. `sap.m.MessageToast` can register a bare `sap.ui.core.Popup`, and a bare popup can also be interactive. The [demo component](../../packages/demo-app/webapp/Component.ts) tracks only entries added by its own feedback calls in a `WeakSet`. A simultaneous dialog or another popover still blocks ordinary actions.

## Dialog Escape Interop

Let `sap.m.Dialog` handle Escape. Use its `escapeHandler` for a close decision and `afterClose` to release any pushed scope. An ordinary Escape shortcut yields to the dialog even if `suppressInPopups` is disabled. A recorder cancels when Escape is observed without consuming the dialog's own close request.

For a dialog-local action, add the dialog as a dependent of its view or create it under the component owner. Register the action in the dialog scope with `suppressInPopups: false`. A scope never grants ownership of a foreign dialog.

## Display Formatting

[`formatForDisplay`](../../packages/hotkeys/src/internal/format.ts) formats each sequence step separately. `Mod+Shift+S` becomes `⇧⌘S` on macOS and `Ctrl+Shift+S` on Windows and Linux. Special keys use display symbols or short labels.

## Sequences and recording

After chord handling, the lazy `SequenceManager` advances pending matches and indexes new ones by first key and scope. Each step has a monotonic deadline as well as a timer. Only registrations that were live at capture and remain unchanged can match. See [Multi-Key Sequences](./SEQUENCES.md).

The [key state tracker](../../packages/hotkeys/src/KeyStateTracker.ts) remains active during recording and dispatch suspension. It tracks physical codes separately when two keys report the same value. Releasing one Shift key twice leaves the other held. Trusted events reconcile held modifiers against their flags. Releasing a modifier on macOS also clears non-modifiers whose keyup may have been lost. The tracker sends at most one change notification per key event.

The recorder accepts one fresh, unclaimed press outside editable fields. Starting it resets pending sequences and detaches the previous recorder. Escape, Tab, loss of app focus, blur and deactivation cancel the session. A recorder with `recordTab: true` may record an unclaimed Tab or Shift+Tab after native handlers. Repeats of an accepted key stay out of both dispatch phases until release or a fresh press.

## Design Context & Alternatives

For a view action with focus inside its scope control, consider UI5's native command support. See [the `CommandExecution` comparison](../../packages/hotkeys/README.md#compared-to-sapuicorecommandexecution) for focus, validation, hints and customization.

### Comparison with TanStack Hotkeys

Both libraries support named scopes, element targets, `Mod`, live options and `enabled` predicates. Their event and ownership models differ.

| Aspect           | TanStack Hotkeys 1.0.1                                 | `ui5-lib-hotkeys`                                              |
| ---------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| Lifetime         | Shared manager per loaded core copy                    | Component-owned manager and registration groups                |
| Dispatch         | Target and phase listeners, document bubble by default | Window bubble by default, explicit chord overrides in capture  |
| Scopes           | Multiple active scopes with optional exclusivity       | Stack top plus global fallback, router-managed entry           |
| Duplicate chords | Warn, error or allow. Tied callbacks can all fire.     | Also supports replace. First eligible match in each pass wins. |
| Sequences        | Arrays with target and conflict support                | Space-separated strings with per-binding progress callbacks    |

The [TanStack Hotkeys 1.0 review](./TANSTACK-HOTKEYS-V1.md) compares the implementations, reports browser and UI5 packaging experiments, and lists proposed improvements.

### FLP & Standalone Compatibility

With no host options, a standalone manager accepts events across its window. In the launchpad, supply `component` or an explicit `ownsEvent` predicate. A manager that finds `sap/ushell/Container` already loaded and has neither owner setting stays silent and logs a warning. A manager cannot infer who constructed it from the shell's current app during navigation.

The component policy resolves the current root DOM on each event. Controls in the static area are checked through `Element.closestTo`, `Component.getOwnerComponentFor` and the UI5 parent chain. A custom predicate replaces the component policy and must cover both key and focus events. A host with several standalone roots should supply explicit boundaries.

Tile entry, deep links and UI5 rerendering can leave focus on the document body. For those keys the FLP policy checks the visibility of the explicit owner and looks up `AppLifeCycle.getCurrentApplication()` at the time of the key press. It compares `componentInstance` with the supplied owner and rejects Home. A shell interaction rules out a body fallback even while the app remains visible. If the optional service cannot identify a current app, an app focus or pointer interaction is required. Deactivation and window blur clear the fallback.

[FLP keep-alive](https://help.sap.com/docs/ABAP_PLATFORM_NEW/a7b390faab1140c087b8926571e942b7/921e7e2e45494f9a87ae70624155fd7c.html) can retain the same manager across navigation. The [demo component](../../packages/demo-app/webapp/Component.ts) forwards both UI5's activation hooks and the FLP suspend/restore contract. The [sandbox tests](../../packages/kiosk-keyboard/test/e2e/flp-hotkeys.spec.ts) exercise shell focus, app-owned dialogs, UI5 command collisions and actual navigation.

See also [UI5 CommandExecution focus issue #2788](https://github.com/UI5/openui5/issues/2788), [Fiori Elements keyboard shortcuts](https://ui5.sap.com/sdk/docs/topics/0cd318c83ec5473d9a091c1782d03c21.html), [FLP keyboard shortcuts](https://help.sap.com/docs/btp/sap-fiori-launchpad-for-sap-btp/keyboard-shortcuts-5823b11296014b819d98fb108b4bc1c4), [TanStack Hotkeys](https://github.com/TanStack/hotkeys).
