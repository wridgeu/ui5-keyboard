# Multi-key sequences

Register a space-separated string on the [component manager or a controller group](../../packages/hotkeys/README.md#registration-group). Each step is an ordinary chord. `"Ctrl+K Ctrl+C"` has two steps. The timeout applies between steps.

```ts
const inbox = group.register("G I", () => router.navTo("inbox"), {
  scope: "overview",
  description: "Go to inbox",
  timeout: 1000,
  onPending: ({ nextKey }) => showHint(nextKey),
});
```

The [sequence demo](../../packages/demo-app/webapp/controller/HotkeysSequences.controller.ts) combines hints for `G I` and `G S`. It clears the hint on completion, timeout and disable, and clears its own timer on view exit.

## Matching a press

[`HotkeyManager`](../../packages/hotkeys/src/HotkeyManager.ts) creates a [`SequenceManager`](../../packages/hotkeys/src/internal/SequenceManager.ts) on the first sequence registration. The sequence matcher receives the same event, scope, field and popup state as the chord matcher. It runs after ordinary chords if the press is still current. The [dispatcher](./ARCHITECTURE.md#dispatch-pipeline) has already given the shell, UI5 commands and focused controls a chance to act.

1. For each pending match, clear the old timer. A step at or beyond its deadline expires, even if the browser has delayed the timer. A wrong key drops the match.
2. Choose one completed binding, preferring the active scope over global. Clear all pending matches before invoking its callback. Only completion applies `preventDefault` and `stopPropagation`.
3. If nothing completed, look for new starts using the first-key index in the active scope and then global. One key can advance a match and start another. An overlapping prefix evaluates the same registration's `enabled` predicate once per press.
4. Commit new and advanced matches and arm their timers before calling `onPending`. An earlier callback can remove a binding or destroy the manager. Recheck each remaining notification before delivery.

A binding must be active and unchanged since keydown capture. Registrations installed by a chord callback cannot claim the same press. Each step checks the current input and popup policy. A repeat, modifier alone, IME composition or Windows AltGr input never advances a sequence.

## Shared prefixes and priority

| Registered                     | Input                           | Result                                                                                             |
| ------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `G I` and `G S`                | G, S                            | Both report progress on G. Only `G S` completes.                                                   |
| `G` and `G G`                  | G, G                            | The chord runs on both presses. The sequence completes on the second if dispatch is still current. |
| `G I` in global and `overview` | G, I while `overview` is active | Only the scoped sequence completes.                                                                |
| `G I` and `G I S`              | G, I, S                         | The shorter sequence completes on I and clears the longer match.                                   |
| `G I` and `S A`                | G, S, A                         | S drops `G I` and starts `S A`.                                                                    |

A successful capture override ends the press before sequence matching. A sequence cannot request `overrideNative: true`. Element targets and duplicate-chord conflict policies do not apply to sequences.

## Progress and cancellation

`onPending` receives a copy of the sequence steps, `completedSteps`, `totalSteps` and `nextKey`. It reports intermediate matches only. If your UI displays a hint, arrange to dismiss it on timeout too. `inbox.setOptions({ onPending: null })` stops future notifications.

| Transition                                                      | What happens                                                                                                      |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `setOptions({ enabled: false })` or unregister                  | Drop progress and timers for that binding. Re-enabling starts fresh.                                              |
| Set a new `timeout`                                             | Use it for newly matched steps. Existing deadlines stay in place.                                                 |
| Scope change, recording starts, dispatch guard acquired         | Reset all progress, even if the guard is released before the next key.                                            |
| Loss of app ownership, window blur, hidden page or deactivation | Clear progress with the other transient keyboard state.                                                           |
| Native handler consumes a key                                   | Break the sequence. If propagation stopped before window bubble, the next capture discards the interrupted press. |
| Group or manager destruction                                    | Release the affected registrations, callbacks and timers.                                                         |

See the [registration options](../../packages/hotkeys/README.md#sequences) and [sequence tests](../../packages/hotkeys/test/qunit/SequenceManager.qunit.ts).
