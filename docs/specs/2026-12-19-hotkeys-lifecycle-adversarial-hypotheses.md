# Hotkey precedence and lifecycle checks · 19 December 2026

These are the failure modes to test before trusting a green run.

- A new QUnit page might never run. Check its reported count and require a nonzero runner exit on the old dispatcher.
- A silent shortcut might just be broken. Send a positive control to the same focused element, check the native action and browser cancellation, and try the explicit override.
- A recorder could consume button activation or toolbar navigation, or ignore every key on the widget. Check that the control keeps its keys and the next unclaimed key is recorded.
- A duplicate warning could describe registration order even when an override wins. Exercise both orders and compare the warning with the callbacks.
- An abort test could pass after checking only its own signal. Break guard release and check that the next command stays blocked in the live app.
- A shell reservation list might hide a broken dispatch phase. Use a command outside the list and an actual UI5 command, plus a native handler that calls only `preventDefault()`.
- The shell can forward a key by its numeric code even when a keyboard layout reports a different character. Check that the forwarded key stays available to FLP and a physical key alone does not misclassify AZERTY input.
- A focused shell control might be protected only because a toast is still open. Assert the popup state, then exercise the same keys in the active app.
- A stale router test might miss the listener snapshot. Remove the attachment checks and require the real router tests to fail.
- Deactivation might suppress callbacks while a recorder, held key, focus fallback or partial sequence survives. Test the next press after reactivation and a second active manager.
- A timeout test might only exercise timer delivery. Block the task past the deadline and dispatch before yielding.
- A test of popup suppression might pass by blocking everything. Verify feedback alone, a simultaneous interactive popup, a dialog and no loaded `sap.m`.
- A clean build might conceal an outdated published type surface. Compile and run consumers against the packaged artifact.
- A version bump or unsupported preview option might leave the legacy sandbox running. Inspect the scripts and tile configuration loaded by the real shell. Exercise both entry points, the Pages subpath, the raw demo tile and the existing OpenUI5 baseline.
- Sharing the dispatch filters might allow registrations added during a key press to run, or run a predicate twice for diagnostics. Remove each eligibility check in isolation and verify that the corresponding regression fails.
- A recorder could consume text composition after its filter moves into the dispatcher. Verify that a real recording still waits for an eligible key and that an inactive recorder cannot displace the active one.
- A long-lived component might retain removed callbacks or detached targets through a group, a scope, a recorder or a handle. Keep those objects alive, force browser garbage collection and compare weak references before and after disposal. Keep one live registration as a positive control.
- An FLP service can resolve or reject after the app leaves. Exercise both outcomes with an active sibling. A failed or delayed foreground check must never activate an unknown manager.
- A callback that returns a rejected promise could escape the synchronous error boundary. Check rejection reporting and make sure promise settlement cannot replay a shortcut or revive a cancelled recorder.
- Listener teardown might silence dispatch while retaining handlers. Check the actual abort signals for focus and keyboard listeners and exercise deactivate, restore and destroy more than once.
- A mutation can pass all tests when the wrong test runs. Check Stryker's unmutated test count, per-test coverage and representative surviving mutations against the QUnit runner.
- A clean manager test can miss a reference from the actual application. Track the manager, component, navigation history, page DOM and models across multiple tile visits. Check again after navigation timers settle.
- A public declaration can depend on shell types even when the example uses only OpenUI5. Compile all emitted declarations with access to the workspace's SAPUI5 types removed and repeat with a deliberately leaked type reference.
- Teardown can re-enter through an active recorder. Check the manager's public state from inside the detach callback and try to register an action there.
- A callback target may unregister itself before returning a different element. Verify the unhandled reason and check which predicate ran.
- A test of promises in the same realm can miss a thenable supplied by another library. Check a rejecting thenable and an action that stays pending across destruction.
- If a native handler stops a key before bubble, an unrelated capture override might keep that event's DOM path alive until the next key. Detach the target and collect it while the manager stays active.
- A repeated key can change its reported character while retaining the same physical code. Check that releasing it cannot clear a different held character and that a duplicate keyup cannot release another physical key.
- Removing target wrappers could change duplicate ordering or conflict handling. Reassign the same element or resolver and confirm that the original winner remains first.
- A negative-only assertion could pass when dispatch is entirely broken. Pair it with a working action or observable state transition, then compare the old and new mutation results.

## What the tests showed

- The first run against the previous dispatcher failed 29 tests across four suites. Twelve failures came from the new [native priority tests](../../packages/hotkeys/test/qunit/native-priority.qunit.ts), five from [router integration](../../packages/hotkeys/test/qunit/router-integration.qunit.ts), eleven from [sequences](../../packages/hotkeys/test/qunit/SequenceManager.qunit.ts) and one from [popup handling](../../packages/hotkeys/test/qunit/dialog-scope.qunit.ts). The runner exited with status 1. All 491 tests across 19 QUnit pages passed on OpenUI5 1.120.51, 1.136.18 and 1.154.0. The oldest run is an extra compatibility check. The supported minimum stays at 1.136.
- A stopped key broke a pending sequence even when the app never received the bubble event. A delayed timeout callback could no longer extend a sequence. Changing scope, deactivating the component, hiding the page and starting a recording each cleared progress. Re-enabling a disabled sequence could not revive its prefix.
- On OpenUI5 1.136, Save fired with a real `sap.m.Menu` open. Neither `hasOpenDialog()` nor `hasOpenPopover()` saw the unified menu. Checking the event path suppressed Save on both 1.120 and 1.136, left an opted-in F8 action available and allowed Save again after Escape. The [launchpad tests](../../packages/kiosk-keyboard/test/e2e/flp-hotkeys.spec.ts) also exercise newer popover-backed menus.
- The launchpad initially ignored shortcuts until the app received focus. On tile entry and direct links the test now sends a key without first focusing an app control. A second visible component, the Home page and a click on shell content cannot claim the same fallback. Native Alt+H and a manifest `CommandExecution` for Ctrl+S each won by default. A scoped override took priority only while eligible.
- All 27 launchpad scenarios passed on both SAPUI5 1.149.0 and 1.154.0. Ctrl+F1 opened the shell's Keyboard Shortcuts dialog without running the app binding. In a pair of nested dialogs, Escape cancelled recording and closed only the top dialog. Navigating away and back through a tile exercised destruction, suspend/restore and deactivate/activate. The retained manager responded once after re-entry.
- In the SAPUI5 1.154 sandbox, Enter and Space each activated the focused Record button. Recording continued until K. With focus on a non-editable area outside the button, the recorder captured Enter, Space and ArrowRight in separate sessions.
- A real edit exposed an empty model value when the field still displayed the draft. The [integration example](../../packages/demo-app/webapp/controller/Integration.controller.ts) now uses live updates and one validation and Save action for keyboard and button. An invalid edit stays unsaved.
- The standalone app also passed on OpenUI5 1.149 in Chromium and Firefox without requesting shell resources. In both browsers, focusing the input as soon as its DOM appeared let UI5 navigation subsequently move focus to the Back button, even without pressing Save. Clicking the field after navigation and saving left focus in the field.
- The [sandbox test](../../packages/kiosk-keyboard/test/e2e/flp-lifecycle.spec.ts) checks which bootstrap and tile configuration actually loaded. SAPUI5 1.154 Core started without loading a shell in a manifest-only experiment. The 1.x boot script loaded the modern provider. A static Pages build under a project subpath opened both tiles in Chromium and Firefox, including the keyboard fonts, with no missing resources.
- The [package checks](../../tools/check-package-smoke.mjs) verified the installed declarations with Bundler and NodeNext resolution and built a JavaScript consumer. A browser check loaded the packed library preload with OpenUI5 1.136 Core, without `sap.m` or `sap.ushell`, and exercised native button activation, a shadow-root input, sequences, recording, activation and destruction in Chromium and Firefox.

### Callback and lifetime checks

- The [listener test](../../packages/hotkeys/test/qunit/native-priority.qunit.ts) observed a single `AbortSignal` on keyboard, focus, pointer, blur and visibility listeners. Restoring a retained component kept the signal alive. During destruction the manager already reported inactive when the recorder's detach callback tried to register a shortcut.
- The [async tests](../../packages/hotkeys/test/qunit/negative-edge-cases.qunit.ts) exercised rejected action callbacks, pending notifications and synchronous decisions. A separate thenable probe reported one rejection after teardown and immediate keyboard cancellation. [Aborting an application request](../../packages/hotkeys/test/qunit/event-dispatcher.qunit.ts) released the guard in `finally`. A live manager resumed. A destroyed manager stayed inactive.
- Two [held-key regressions](../../packages/hotkeys/test/qunit/KeyStateTracker.qunit.ts) failed before the fix. Releasing Shift twice could clear the opposite Shift key. After Shift changed the character on a repeating number key, releasing the top-row `1` could clear a held numpad `1`.
- The Node runner warned about open handles. At shutdown the two reported handles were the pipes for standard output and standard error. Browser retention was measured separately.

### Retained references

A Chromium probe kept registration handles, groups, released scopes, guards, destroyed recorders and unresolved service promises alive. It used `WeakRef` and three DevTools garbage collections to check what could still be reached.

| Probe                                                                         | Before                         | After                                                   |
| ----------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------- |
| Removed group callbacks and detached targets                                  | 40 of 40 retained per category | 0 of 200                                                |
| Destroyed recorder callbacks                                                  | 40 of 40 retained              | 0 of 200                                                |
| Managers reached through released scopes, removed handles or destroyed groups | 40 of 40 retained per category | 0 of 200                                                |
| Last target stopped before bubble while a capture override exists             | 1 retained until teardown      | 0 retained                                              |
| Deliberately live conflict replacement                                        | 40 of 40 retained              | Only the current action remained. After teardown, zero. |

The final run also retained an unresolved application promise. Its callback state, target and manager were collectible in all 200 cycles. These checks cover the sampled references in Chromium.

The static SAPUI5 1.154 sandbox exposed three more references that the isolated manager test could not see.

- After five launches and exits, navigation timers initially kept all five components reachable. Once those timers settled, the global shell service still referenced the most recent component. Its manager was still reachable after 63 seconds. [Component exit](../../packages/demo-app/webapp/Component.ts) now clears the manager field after destruction.
- A theme listener retained five destroyed `sap.m.Shell` controls and the models propagated to them. Removing this nested shell allowed earlier models to be collected. The [manifest](../../packages/demo-app/webapp/manifest.json) now gives UI5 responsibility for destroying both JSON models.
- After navigation within the app, the last `sap.m.App` still held a detached page through its saved focus target. In the tested UI5 sources, its exit hook skips the focus cleanup in `sap.m.NavContainer`. The [root view](../../packages/demo-app/webapp/view/App.view.xml) now uses that navigation control directly.

The final checks kept the registration groups, handles and recorders alive. In five tile visits and a separate run through seven routes, Chromium collected every sampled hotkey manager, chord callback, sequence callback, recorder callback and main page element. After navigation settled, only the last component, its router and one instance of each model were still reachable among the other samples.

The app and page bounds matched the previous layout at widths of 360, 768, 1280 and 1920 pixels in Chromium, both standalone and in FLP. Firefox at the same sizes and Chromium with a touch profile in portrait and landscape showed no page overflow. In the [nested targets demo](../../packages/demo-app/webapp/controller/HotkeysTargetBubble.controller.ts), hiding and showing the input replaced its DOM. Both browsers still dispatched one action per Escape and restored automatic focus on leaving the route.

### Mutation and packaging checks

Thirteen separate changes to a disposable copy exercised the registration and sequence filters, callback order, router attachment, native reservations, abort and promise handling. One initially survived. Removing the current-press check let a capture override take Alt+H after its predicate closed the editor. The test now checks that the shell receives this key. Each of the thirteen changes produced at least one failing test and the unchanged copy passed.

StrykerJS 10.2.0 ran 489 QUnit tests in Chromium with OpenUI5 1.136.18 before the recorder and duplicate warning tests were added. Across 23 hotkey source files it generated 2,849 mutations. Tests killed 2,292, one timed out, 533 survived and 23 had no coverage. The timeout came from deleting the body of the loop that walks UI5 owners. Stryker counts it as detected, giving a mutation score of 80.48%. The run reported zero runtime errors.

To check the effect of consolidating tests, we compared the interim 504-test run with the 489-test run. We matched 2,514 mutations uniquely by file, operator, trimmed source lines, columns and replacement. The smaller suite killed 107 additional matched mutations and missed none previously killed. This comparison excludes ambiguous and changed mutations.

Two follow-up runs caught the old warning when a newer override won. Removing the focused-control check let the recorder take Enter. Removing only the toolbar reservation let it take ArrowRight. Breaking guard release blocked the next command in the live app, and skipping guard cleanup left the destroyed manager suspended. Each run failed on the corresponding assertions.

The package check deliberately inserted a shell type reference into a copy of a private declaration. The OpenUI5-only consumer failed with `TS2688` and passed when the reference was removed. The installed package compiled with strict library checking under Bundler and NodeNext in separate OpenUI5 1.136.18 and SAPUI5 1.154.0 projects.

### Scope of the checks

These are local browser and packaging checks. The FLP scenarios use SAPUI5 sandbox navigation, with a test-only manifest for the UI5 command and keep-alive scenarios. The iframe forwarding case replays the shell's numeric key codes. No customer launchpad, remote iframe or production deployment was involved. The static build succeeded with diagnostics for SAPUI5 PDF fallback bundles, template analysis, a missing chart source map and web component module aliases. Both demo tiles ran without missing files or browser errors in the static checks.
