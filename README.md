<h1 align="center">ui5-keyboard</h1>

<p align="center">
Declarative <strong>hotkeys</strong> and an on-screen <strong>virtual keyboard</strong> for SAPUI5/OpenUI5 and the web.
</p>

An npm-workspaces monorepo with two UI5-native TypeScript libraries, a framework-agnostic Web Component variant of the virtual keyboard, and a demo app exercising all three. Each library is independently consumable and versioned.

> [!CAUTION]
> Large parts of this project were _vibe coded_. I built it with heavy AI assistance while recovering from wrist surgery, one hand and speech-to-text only. If you find rough edges, that is probably why.

## Packages

| Package                                                           | Runtime / Stack         | Description                                                                                                       |
| ----------------------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [`ui5-lib-hotkeys`](./packages/hotkeys/README.md)                 | SAPUI5 / OpenUI5        | Declarative keyboard shortcut management: scopes, multi-key sequences, cross-platform modifiers, hotkey recording |
| [`ui5-lib-kiosk-keyboard`](./packages/kiosk-keyboard/README.md)   | SAPUI5 / OpenUI5        | On-screen virtual keyboard UI5 control: SAP theming, multiple layouts, docked/auto-show mode, touch support       |
| [`kiosk-keyboard-webc`](./packages/kiosk-keyboard-webc/README.md) | Any framework / Vanilla | Native Web Component variant of the kiosk keyboard, built on UI5 Web Components                                   |
| [`demo-hotkeys-app`](./packages/demo-app/README.md)               | SAPUI5 / OpenUI5 + WebC | Demo application showcasing all libraries                                                                         |

## Live Demo

**[Try it live](https://wridgeu.github.io/ui5-keyboard/)**: a self-hosted Fiori Launchpad with two tiles, the SAPUI5 demo app (`ui5.hotkeys` + `ui5.kiosk`) and the framework-less Raw Web Components demo. The SAPUI5 runtime is bundled into the artifact, so there is no external CDN.

[`deploy-pages.yml`](./.github/workflows/deploy-pages.yml) publishes it on pushes to `main` that touch deployable sources (docs and tests are skipped). It provisions GitHub Pages on first run, so no manual setup is needed.

## Kiosk Keyboard Theme Preview

Full-size inline keyboard across all four SAP Horizon themes:

| `sap_horizon`                                                                                                           | `sap_horizon_dark`                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| <img src="./docs/images/kiosk-inline-wide-sap_horizon.png" alt="Inline wide kiosk keyboard in sap_horizon" width="400"> | <img src="./docs/images/kiosk-inline-wide-sap_horizon_dark.png" alt="Inline wide kiosk keyboard in sap_horizon_dark" width="400"> |

| `sap_horizon_hcb`                                                                                                               | `sap_horizon_hcw`                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| <img src="./docs/images/kiosk-inline-wide-sap_horizon_hcb.png" alt="Inline wide kiosk keyboard in sap_horizon_hcb" width="400"> | <img src="./docs/images/kiosk-inline-wide-sap_horizon_hcw.png" alt="Inline wide kiosk keyboard in sap_horizon_hcw" width="400"> |

## Getting Started

### Consumption Modes (UI5 Libraries)

Both UI5 libraries (`ui5-lib-hotkeys` and `ui5-lib-kiosk-keyboard`) publish their prebuilt UI5 `dist/` output as the npm package root:

- native `.ui5/build-manifest.json` at the package root so UI5 CLI reuses the prebuild with no transpiler required
- prebuilt runtime assets under `resources/ui5/{namespace}/` (minified JS, `library-preload.js`, compiled themes, i18n)
- TypeScript declarations (`index.d.ts`, `.d.ts`, `.d.ts.map`, plus `.gen.d.ts` for `ui5.kiosk`) and `src/` for editor Go to Definition

Supported consumption modes (no project shim required):

1. **Installed package + UI5 Tooling** (default, recommended). Install from npm and let UI5 Tooling resolve the prebuilt library from `node_modules` (works in both JavaScript and TypeScript apps). Add the UI5 project name (`ui5.hotkeys`, `ui5.kiosk`) to `builder.settings.includeDependency` when your app build should bundle the library resources into `dist/`. For CDN-bootstrapped static deploys, map the namespaces via `data-sap-ui-resource-roots`. In TypeScript apps, add `"ui5-lib-hotkeys"` / `"ui5-lib-kiosk-keyboard"` to `compilerOptions.types`.
2. **Workspace checkout + UI5 Tooling transpilation** (monorepo / local source dev). Enable `ui5-tooling-transpile` with `transpileDependencies: true` in both the build task and dev-server middleware.
3. **Static middleware escape hatch**. Serve `resources/ui5/{namespace}` via `ui5-middleware-servestatic` when you do not want the package to join your app's UI5 dependency graph.

Per-package `ui5.yaml`, CDN, and middleware snippets are in [hotkeys](./packages/hotkeys/README.md) and [kiosk-keyboard](./packages/kiosk-keyboard/README.md). Neither library requires CSP exceptions (no `eval`, inline script, or remote connections); self-hosting the copied `resources/` avoids cross-origin `script-src` rules.

In all three modes, declare the custom libraries in your app `manifest.json`:

```json
{
  "sap.ui5": {
    "dependencies": {
      "libs": {
        "ui5.hotkeys": {},
        "ui5.kiosk": {}
      }
    }
  }
}
```

Set `sap.ui5.dependencies.minUI5Version` to at least **1.136**. Both libraries declare that minimum. The [hotkey compatibility checks](./docs/shared/TESTING.md#hotkeys-and-the-launchpad) include an older runtime as an extra regression check.

`ui5.hotkeys` is lightweight (no CSS, no heavy dependencies) and best loaded eagerly at app startup.

`ui5.kiosk` includes CSS, theming, and i18n bundles. If the keyboard is only used on specific views or routes, consider `"lazy": true` to defer library loading until the keyboard is first needed:

```json
"ui5.kiosk": { "lazy": true }
```

When the library is used declaratively in an XML view (e.g. `<kiosk:KioskKeyboard .../>`), the framework loads it automatically on first view instantiation. For programmatic usage, load it explicitly before creating controls:

```ts
import Lib from "sap/ui/core/Lib";
await Lib.load({ name: "ui5.kiosk" });
```

### Hotkeys

```bash
npm install ui5-lib-hotkeys
```

Create one manager in `Component.init()` and destroy it in `exit()`. Share it with the component's controllers.

```ts
import HotkeyManager from "ui5/hotkeys/HotkeyManager";

// In Component.init(), after super.init()
this.manager = new HotkeyManager({ component: this });
this.manager.register("Mod+S", () => this.onSave(), { description: "Save" });
```

In the Fiori launchpad, native shell shortcuts, UI5 commands and focused controls take priority by default. See the [complete component lifecycle](./packages/hotkeys/README.md#flp-component-pattern) and [migration guide](./packages/hotkeys/README.md#upgrading-an-existing-app).

### Kiosk Keyboard (UI5 Control)

```bash
npm install ui5-lib-kiosk-keyboard
```

```xml
<mvc:View xmlns:kiosk="ui5.kiosk" xmlns:m="sap.m" xmlns:mvc="sap.ui.core.mvc">
  <m:Input id="myInput" />
  <kiosk:KioskKeyboard controls="myInput" docked="true" autoShow="true" />
</mvc:View>
```

### Kiosk Keyboard (Web Component)

The web component variant (`kiosk-keyboard-webc`) provides the same virtual keyboard as a native custom element. Its consumption model is different from the native UI5 libraries:

- standalone apps: prefer `kiosk-keyboard-webc/bundle`
- advanced ESM setups: use `kiosk-keyboard-webc` with `kiosk-keyboard-webc/Assets`
- UI5 apps: resolve npm modules via `ui5-tooling-modules`, then choose CEM-driven wrapper consumption or a `WebComponent.extend()` bridge

```bash
npm install kiosk-keyboard-webc
```

```html
<script type="module">
  import "kiosk-keyboard-webc/bundle";
</script>

<input id="my-input" type="text" />
<kiosk-keyboard layout="qwerty" controls="my-input"></kiosk-keyboard>
```

See the [`kiosk-keyboard-webc` README](./packages/kiosk-keyboard-webc/README.md) for detailed consumption modes, UI5 integration notes, API reference, attributes, events, and custom layout examples.

## Using Hotkeys and the UI5 Kiosk Keyboard Together

The two UI5 libraries are independent (neither depends on the other) but they complement each other well. A typical kiosk application uses hotkeys for global shortcuts and the virtual keyboard for text input:

```xml
<mvc:View xmlns:kiosk="ui5.kiosk" xmlns:m="sap.m" xmlns:mvc="sap.ui.core.mvc">
  <m:Input id="searchField" placeholder="Search..." />
  <kiosk:KioskKeyboard docked="true" autoShow="true" controls="searchField" />
</mvc:View>
```

```ts
// Controller - register hotkeys alongside the virtual keyboard
onInit(): void {
  const manager = this.getOwnerComponent().getHotkeyManager();
  const group = manager.createGroup();
  group.register("Mod+K", () => this.byId("searchField")?.focus(), {
    description: "Focus search",
  });
}
```

Both UI5 libraries use standard UI5 lifecycle management (`destroy()`) and coexist on the same page without conflicts. Whether a virtual key tap can reach a hotkey depends on `fKeyMode`:

- **`Virtual`** (the default): the keyboard fires its own `keyPress` event and no native `keydown`, so taps never trigger hotkeys registered via `HotkeyManager`.
- **`Native`**: F-key taps dispatch a real bubbling, cancelable `keydown`, and `HotkeyManager` does not filter on `isTrusted`, so a matching hotkey can run. Whether it does is then up to `ignoreInputs`: under the default `"auto"`, a single-key or Alt/Shift-only hotkey is suppressed while the focused target is editable.

## Development

Monorepo using npm workspaces. Requires **Node >= 24** and **npm >= 11.10.0** for development (Node 24 ships a satisfying npm). CI runs on Node 24 for OIDC-based npm provenance publishing. Published packages support **Node >= 20.19**, so library consumers are not required to be on Node 24.

```bash
npm install                 # Install all workspaces + apply dependency patches
npm run build               # Build all library dist/ artifacts
```

### Dev Servers

| Command                      | Description                                   | Port |
| ---------------------------- | --------------------------------------------- | ---- |
| `npm start`                  | Build the web component, then serve the demo  | 8080 |
| `npm run start:flp`          | Demo app in FLP sandbox (SAPUI5 + ushell)     | 8080 |
| `npm run start:hotkeys`      | Hotkeys QUnit test runner                     | 8081 |
| `npm run start:kiosk`        | Kiosk keyboard QUnit test runner              | 8082 |
| `npm run start:kiosk:visual` | Kiosk visual test page (same server as kiosk) | 8082 |
| `npm run start:kiosk-webc`   | Kiosk web component standalone demo (Vite)    | 8084 |

The test runners start their own servers on fixed ports. See the **Port Map** in [docs/shared/TESTING.md](./docs/shared/TESTING.md) for the full list and which config owns each port.

### Build

```bash
npm run build              # Build all libraries (hotkeys + kiosk + kiosk-webc)
npm run build:hotkeys      # Build hotkeys only
npm run build:kiosk        # Build kiosk-keyboard only
npm run build:kiosk-webc   # Build kiosk-keyboard-webc only
npm run build:demo         # Build demo app only
npm run build:all          # Build libraries + demo app
npm run clean              # Clean all dist outputs
```

### Test

```bash
npm test                          # Core suite across all packages (QUnit + desktop e2e + Vitest + Web Test Runner)
npm run test:hotkeys              # Hotkeys QUnit
npm run test:kiosk                # Kiosk QUnit + desktop e2e
npm run test:kiosk-webc           # Kiosk webc unit tests (Vitest)
npm run test:e2e:all-devices      # All e2e across the device matrix (kiosk + webc)
```

The full per-package catalog (multi-device matrix, FLP lifecycle, smoke checks, visual-baseline management, README screenshot regeneration, coverage) and e2e prerequisites are documented in [docs/shared/TESTING.md](./docs/shared/TESTING.md) and [docs/images/README.md](./docs/images/README.md).

### Code Quality

```bash
npm run check              # Full quality gate with smoke checks + sequential multi-device e2e
npm run check:base         # Quality gate without multi-device e2e / FLP
npm run fmt                # Format (oxfmt)
npm run fmt:check          # Check formatting without fixing
npm run lint               # Lint (oxlint)
npm run lint:fix           # Lint with auto-fix
npm run lint:ui5           # UI5 linter across all workspaces
npm run typecheck          # Typecheck all workspaces (incl. e2e tests)
```

## Project Structure

```
ui5-keyboard/
├── packages/
│   ├── hotkeys/               # ui5-lib-hotkeys (ui5.hotkeys namespace)
│   ├── kiosk-keyboard/        # ui5-lib-kiosk-keyboard (ui5.kiosk namespace)
│   ├── kiosk-keyboard-webc/   # kiosk-keyboard-webc (native web component)
│   └── demo-app/              # Demo application
│       ├── ui5.yaml           # OpenUI5 dev server config (default)
│       ├── ui5-flp.yaml       # SAPUI5 1.154 sandbox, FLP tests and self-hosted Pages build
│       └── webapp/flp.html    # Shared launchpad entry point
├── tools/                     # Custom oxlint JS plugins, twin-drift / i18n / packaging checks, build scripts
├── patches/                   # Local dependency patches (patch-package), applied on npm install
└── docs/                      # Architecture, reference, proposals, specs, and README screenshots
```

## Documentation

Browse the full [Documentation Index](./docs/README.md) for every guide, architecture deep-dive, proposal, and spec. Highlights:

| Document                                                                       | Description                                                            |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [Docs Index](./docs/README.md)                                                 | Complete map of all documentation in the repository                    |
| [Glossary](./docs/GLOSSARY.md)                                                 | Shared terms and concepts across all packages                          |
| [Testing Guide](./docs/shared/TESTING.md)                                      | Test suites, port map, visual baselines, and CI vs. local runs         |
| [API Stability Policy](./docs/shared/API-STABILITY.md)                         | Stable vs. internal import boundaries and pre-1.0 versioning           |
| [CSS Sizing Reference](./docs/shared/CSS-SIZING-REFERENCE.md)                  | Public CSS custom properties, defaults, and sizing rationale           |
| [Responsive Layout Patterns](./docs/kiosk/RESPONSIVE-LAYOUT-PATTERNS.md)       | Container-query breakpoints, compact layouts, and `Popover` workaround |
| [Multi-key Sequences](./docs/hotkeys/SEQUENCES.md)                             | Hotkeys sequence system design and rationale                           |
| [Web Component Consumption](./docs/kiosk-webc/CONSUMPTION.md)                  | Build pipeline, exports, tag scoping, and limitations                  |
| [Consumption Research](./docs/shared/UI5-WEBCOMPONENT-CONSUMPTION-RESEARCH.md) | UI5 vs. standalone consumption comparison                              |
| [Documentation Screenshots](./docs/images/README.md)                           | Regenerating all README screenshots with Playwright                    |
| [Tools](./tools/README.md)                                                     | Custom oxlint plugins, drift checks, and dev scripts                   |
| [Patches](./patches/README.md)                                                 | Local dependency patches applied via `patch-package`                   |

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup instructions, commit conventions, and PR guidelines.

## License

[MIT](./LICENSE)
