# demo-hotkeys-app

Demo application for all three workspace libraries:

- `ui5-lib-hotkeys` (`ui5.hotkeys`)
- `ui5-lib-kiosk-keyboard` (`ui5.kiosk`)
- `kiosk-keyboard-webc` (native web component, consumed via `ui5-tooling-modules`)

## Run

From repo root:

```bash
npm install
npm start
```

Application URL: `http://localhost:8080/index.html`

### Build dependencies

The demo app consumes three workspace libraries:

- `ui5-lib-hotkeys` and `ui5-lib-kiosk-keyboard` are transpiled from source at dev time by `ui5-tooling-transpile` (no pre-build needed).
- `kiosk-keyboard-webc` must be built before the demo can start because `ui5-tooling-modules` reads the Custom Elements Manifest (CEM) from its `dist/` folder to auto-generate the UI5 wrapper. `npm start` at the repo root handles this automatically via `npm run build:kiosk-webc`.

If you start the demo app directly (`npm run start -w packages/demo-app`), you must build the webc package first:

```bash
npm run build:kiosk-webc
npm run start -w packages/demo-app
```

### UI5 configurations

| Config                         | Runtime         | Used by                                                                           |
| ------------------------------ | --------------- | --------------------------------------------------------------------------------- |
| [ui5.yaml](./ui5.yaml)         | OpenUI5 1.149.0 | `npm start` and `npm run build:demo` for the standalone app                       |
| [ui5-flp.yaml](./ui5-flp.yaml) | SAPUI5 1.154.0  | `npm run start:flp`, `npm run test:kiosk:e2e:flp` and the self-hosted Pages build |

The launchpad needs `sap.ushell`. Only the FLP configuration includes it. The sandbox provider is available from SAPUI5 1.147 and its URL tiles from 1.150. The standalone app stays on OpenUI5 1.149 and the libraries retain their 1.136 baseline. The first run downloads the framework into `~/.ui5`.

### Fiori Launchpad sandbox

```bash
npm run start:flp
```

The root command builds the web component and opens [the sandbox](http://localhost:8080/flp.html). The previous `/test/flp.html` URL forwards shell parameters and app routes. To open the sequences example directly, use [DemoApp-display](http://localhost:8080/flp.html#DemoApp-display&/hotkeys/sequences).

Development, Playwright and Pages all load [flp.html](./webapp/flp.html). It starts the sandbox provider before Core. The provider reads [fioriSandboxAppConfig.json](./webapp/fioriSandboxAppConfig.json), loads the app manifest and starts the shell. The sandbox owns renderer creation.

**Why keep `SandboxBootTask.js`?** SAPUI5 1.154 marks this script deprecated for the transition to manifest-based boot, while its 1.x sandbox sample still runs it before Core. With only `data-sap-ui-boot-manifest`, the 1.154 bootstrap loaded Core and never requested the sandbox manifest. Recheck that behavior before removing the script on a major UI5 upgrade.

The [root view](./webapp/view/App.view.xml) uses `sap.m.NavContainer` for routing. The launchpad supplies the shell. The [standalone host](./webapp/index.html) supplies the viewport height. UI5 owns both JSON models through the [manifest](./webapp/manifest.json). The [lifecycle checks](../../docs/specs/2026-12-19-hotkeys-lifecycle-adversarial-hypotheses.md#retained-references) explain how these choices affect cleanup.

[Component.ts](./webapp/Component.ts) creates one manager, forwards the activation and suspension hooks and releases the manager on exit. The [FLP tests](../kiosk-keyboard/test/e2e/flp-hotkeys.spec.ts) exercise shell focus, native Alt+H, a UI5 Save command, dialogs, menus, recreation and both retention contracts. Keep-alive is enabled only in the relevant test scenarios.

### GitHub Pages build

```bash
npm run build:pages
```

The build bundles SAPUI5 and the workspace libraries with `ui5 build --all`, [trims the runtime](../../tools/trim-pages-dist.mjs) and [adds the standalone web component demo and its URL tile](../../tools/add-pages-webc-demo.mjs). Serve `packages/demo-app/dist/` from a static host and open `flp.html`. The [Deploy Pages workflow](../../.github/workflows/deploy-pages.yml) copies this directory into `_site/` and makes the launchpad the site entry point.

## Purpose

This app is a scenario catalog for keyboard-heavy UX in UI5. It shows:

- cross-view and route-scoped hotkeys
- conflict strategies and target-element scoped shortcuts
- virtual keyboard patterns for docked, popover, dialog, multi-instance, and programmatic control
- integration with native UI5 web components and custom web components

## Hotkeys Scenarios

### Main View (`#/`)

The main page links to each scenario. The [component](./webapp/Component.ts) registers `Mod+S` and Escape as global fallbacks for unclaimed app keys. Controllers register route-specific actions on the same manager. Native launchpad actions, UI5 commands and focused controls have priority.

### Detail View (`#/detail`)

- Same key, different scope behavior (`F5` in `detail` scope)
- Scoped back navigation shortcut (`Mod+B`)
- Reuse one `HotkeyRecorder` for the view. Leaving the route cancels recording and view exit destroys it.

### Hotkeys Hub (`#/hotkeys`)

Landing page linking to the dedicated hotkeys demos.

### Sequences (`#/hotkeys/sequences`)

- Two-step command sequences with pending-state feedback
- A checkbox to disable letter shortcuts and discard pending progress

### Target Bubbling (`#/hotkeys/target-bubbling`)

- The [controller](./webapp/controller/HotkeysTargetBubble.controller.ts) registers Escape once per target. Each resolver reads the current control DOM, so the bindings survive rerendering.
- Escape in the input runs the inner action. The button runs the outer action. Focus elsewhere on the page runs the route fallback.

### Conflict Behavior (`#/hotkeys/conflict`)

- Warn / Allow / Replace / Error strategies for duplicate registrations
- Side-by-side comparison of conflict resolution outcomes

## Integration Demo

### Combined Page (`#/integration`)

- Combined page showing `ui5.hotkeys` and `ui5.kiosk` together in one flow
- Save validates the latest input through the same action for the button and Mod+S. The app keeps the saved value in memory and leaves focus in the field on a keyboard save.

## Kiosk Keyboard Scenarios

### Kiosk Hub (`#/kiosk`)

Landing page linking to all kiosk demos.

### Docked Keyboard (`#/kiosk/docked`)

- Docked auto-show keyboard for multiple input types
- `autoType` switching (Full vs Numpad based on focused control)
- Layout and F-key mode switching
- Mobile keyboard behavior toggle (`Custom` / `Native` / `Auto`)
- Inline numpad as non-docked secondary keyboard
- `accentVariants` press-and-hold / right-click accent popup on any letter key (hold a for à á â ä, s for ß, Shift+s for ẞ)

### Form Workflow (`#/kiosk/form-workflow`)

- Self-service check-in flow with progress tracking
- Enter-to-advance behavior across fields
- Keyboard type adaptation per field type

### Multi-Keyboard (`#/kiosk/multi-keyboard`)

- Two independent keyboard instances on one page
- Isolation through `controls` targeting
- Docked full keyboard + inline numpad working simultaneously
- Shared-target ref-count visualization for `inputmode` suppression (open A/B, close order)

### Popover Keyboard (`#/kiosk/popover`)

- On-demand popover keyboard per field
- Input-specific targeting using `CustomData`

### Dialog Integration (`#/kiosk/dialog`)

- Dialog without embedded keyboard (docked keyboard auto-closes/reopens with focus changes)
- Dialog with embedded keyboard

### Controls Targeting (`#/kiosk/input-ids`)

- Selective targeting using `controls`
- Mixed target controls (`Input`, `StepInput`)
- Native UI5 Web Component input (`@ui5/webcomponents/dist` XML namespace) targeted directly via `controls`
- Custom Web Component input targeted directly via `controls` (UI5 wrapper control with `setValue` bridge)
- Native custom element usage in XML via `sap.ui.core.webc.WebComponent` wrapper controls

### Programmatic Control (`#/kiosk/programmatic`)

- Imperative API: `show()`, `close()`, type switching, `resetKeyboardType()`
- Runtime layout registration and selection (all built-in layouts including Japanese Kana appear in the layout dropdown)
- Lifecycle/status events (`afterOpen`, `afterClose`, layout change)

### Custom Layouts Gallery (`#/kiosk/custom-layouts`)

Five layouts declared as `<kiosk:CustomLayout>` children in the view, with no controller
code configuring them:

- Emoji picker
- IP address pad
- Currency pad
- Icon + Label (dual icon+label rendering, capsLock overrides)
- Arabic digits, shipped as its own element (`<demo:ArabicDigitsCustomLayout>`) carrying
  its rows and `keycapLang` together

Demonstrates key width, action keys, icons, label overrides, and dual icon+label
rendering. Rows arrive through a `layouts>` JSON model, which is why the opening
selection waits for the first render: a control is built before it joins its view, so a
bound `rows` has not resolved during `onInit`.

The **Variant Tiers** section on the same page shows how long-press accents resolve.
The keyboard sets `accentVariants` and a `defaultVariants` house set; one custom layout
overlays the built-in `qwerty` with its own `variants`, and another declares
`suppress="Variants"` on `qwertz-de`:

- QWERTY arms `a`/`s` from the layout's own table, `q`/`w` from the house set, and the
  rest from the built-in Latin table - the three tiers composing per base letter
- QWERTZ arms nothing at all, because a suppressed facet discards every tier below it

### Component-Level Keyboard (`#/kiosk/component`)

- Keyboard created in controller and placed in static UI area
- Reused across route round-trips while the demo controller remains alive

### Focus Scenarios (`#/kiosk/focus-scenarios`)

- Focus transitions, deferred close behavior, and composite-control targeting
- Live focus event log for troubleshooting docked `autoShow` flows

### i18n Extensibility (`#/kiosk/i18n-extensibility`)

- New language bundles and label overrides
- Programmatic override hooks for runtime text customization

### Script Input (`#/kiosk/script-input`)

- Multi-language script input demo with composition middleware
- Arabic, Japanese Kana, Korean Hangul layouts with live input
- A second Hangul keyboard with `suppress="Middleware"` on a rows-less
  `<kiosk:CustomLayout>`: the same built-in layout with its composer turned off, so jamo
  are typed straight into the field instead of composing into syllables. Type the same
  keys into both fields to compare.

### Web Component (`#/kiosk/web-component-tooling`)

- `<kiosk-keyboard>` web component consumed directly via XML namespace (`xmlns:kiosk="kiosk-keyboard-webc"`)
- The `ui5-tooling-modules` middleware auto-generates the UI5 wrapper from the Custom Elements Manifest (CEM)
- No manual bridge, no explicit bundle import - the middleware handles everything

## Web component consumption

The `#/kiosk/web-component-tooling` scenario shows the `<kiosk-keyboard>` custom element consumed in a UI5 app via `ui5-tooling-modules`, which auto-generates the `sap.ui.core.webc.WebComponent` wrapper from the package's Custom Elements Manifest. This demo turns tag scoping off (`pluginOptions.webcomponents.scoping: false` in `ui5.yaml`) so the element registers under the canonical unscoped `<kiosk-keyboard>` tag; the scoping, hashed-tag, and `customElements`-registry tradeoffs are covered in [docs/kiosk-webc/CONSUMPTION.md](../../docs/kiosk-webc/CONSUMPTION.md).

The `kiosk-keyboard-webc` README is the canonical reference for consuming the web component outside this demo:

- [`WebComponent.extend()` bridge](../kiosk-keyboard-webc/README.md#3b-webcomponentextend-bridge-reference) for the hand-written wrapper
- [Public CSS custom properties](../kiosk-keyboard-webc/README.md#public-css-custom-properties) and [CSS parts](../kiosk-keyboard-webc/README.md#css-parts) for the full property and `::part()` lists
- [Layout composition](../kiosk-keyboard-webc/README.md#layout-composition) for building composite layouts from building-block rows
