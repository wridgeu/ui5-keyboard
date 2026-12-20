# Documentation Index

Single entry point for all architecture, reference, and design documentation across the `ui5-keyboard` monorepo. For installation and day-to-day API usage, start with the package READMEs:

- [`ui5-lib-hotkeys`](../packages/hotkeys/README.md): declarative keyboard shortcuts for SAPUI5/OpenUI5
- [`ui5-lib-kiosk-keyboard`](../packages/kiosk-keyboard/README.md): on-screen virtual keyboard UI5 control
- [`kiosk-keyboard-webc`](../packages/kiosk-keyboard-webc/README.md): framework-agnostic Web Component virtual keyboard
- [`demo-hotkeys-app`](../packages/demo-app/README.md): demo application covering all three libraries

## Shared Reference

| Document                                                                                    | Description                                                     |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [Glossary](./GLOSSARY.md)                                                                   | Shared terminology (IME, RAII guards, scopes, twin drift, etc.) |
| [API Stability Policy](./shared/API-STABILITY.md)                                           | Stable vs. internal import boundaries and pre-1.0 versioning    |
| [Testing Guide](./shared/TESTING.md)                                                        | Test suites, port map, visual baselines, and CI vs. local runs  |
| [CSS Sizing Reference](./shared/CSS-SIZING-REFERENCE.md)                                    | Public CSS custom properties, defaults, and sizing rationale    |
| [UI5 Event Handling Deep Dive](./shared/UI5-EVENT-HANDLING-DEEP-DIVE.md)                    | UI5 event dispatch, bubbling, and control event patterns        |
| [UI5 TypeScript Event Typing](./shared/UI5-TYPESCRIPT-EVENT-TYPING.md)                      | Typing UI5 control events in TypeScript                         |
| [UI5 Web Component Consumption Research](./shared/UI5-WEBCOMPONENT-CONSUMPTION-RESEARCH.md) | Comparison of standalone vs. UI5 app consumption patterns       |
| [Documentation Screenshots](./images/README.md)                                             | All README screenshots and Playwright regeneration commands     |

## Package Deep-Dives

### Hotkeys (`ui5-lib-hotkeys`)

| Document                                                                                 | Description                                                            |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [Component lifecycle and migration](../packages/hotkeys/README.md#flp-component-pattern) | Share a manager, preserve native shortcuts and handle FLP app switches |
| [Architecture](./hotkeys/ARCHITECTURE.md)                                                | Event ownership, matching order, activation, cleanup and callbacks     |
| [Multi-key sequences](./hotkeys/SEQUENCES.md)                                            | Shared prefixes, deadlines and cancellation                            |
| [TanStack Hotkeys 1.0 review](./hotkeys/TANSTACK-HOTKEYS-V1.md)                          | Feature comparison, dependency experiments, fixes and open decisions   |
| [Lifecycle checks](./specs/2026-12-19-hotkeys-lifecycle-adversarial-hypotheses.md)       | Browser, sandbox and packaging evidence                                |

### Kiosk Keyboard (`ui5-lib-kiosk-keyboard`)

| Document                                                            | Description                                                                  |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [Architecture](./kiosk/ARCHITECTURE.md)                             | Control design, renderer, theming, focus, and text insertion                 |
| [Responsive Layout Patterns](./kiosk/RESPONSIVE-LAYOUT-PATTERNS.md) | Container-query breakpoints, compact layouts, and `sap.m.Popover` workaround |

### Kiosk Keyboard Web Component (`kiosk-keyboard-webc`)

| Document                                                                   | Description                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Architecture](./kiosk-webc/ARCHITECTURE.md)                               | Shadow DOM structure, reactive state, and twin alignment              |
| [Consumption Guide](./kiosk-webc/CONSUMPTION.md)                           | Bundle vs. ESM vs. UI5 consumption, tag scoping, and limitations      |
| [Build Pipeline](./kiosk-webc/BUILD-PIPELINE.md)                           | `ui5nps` codegen, `tsc`, Vite bundle, and distribution formats        |
| [Custom Elements Manifest](./kiosk-webc/CUSTOM-ELEMENTS-MANIFEST.md)       | CEM generation, analyzer constraints, and IDE/UI5 tooling integration |
| [TypeScript & Decorator Setup](./kiosk-webc/TYPESCRIPT-DECORATOR-SETUP.md) | Required `tsconfig` flags and UI5 Web Components decorator patterns   |

## Proposals & Specs

- **[Proposals](./proposals/README.md)**: forward-looking design notes (cross-cutting and package-specific).
- **[Specs](./specs/README.md)**: dated design specifications and adversarial-validation records (`YYYY-MM-DD-<topic>.md`).

### Proposal Status Convention

Each proposal includes a `> Status: <status>` line near the top:

| Status                    | Meaning                                                                        |
| ------------------------- | ------------------------------------------------------------------------------ |
| **Proposal**              | Idea documented, not yet committed to                                          |
| **Accepted**              | Approved for implementation                                                    |
| **In Progress**           | Implementation underway                                                        |
| **Partially Implemented** | Part of the design shipped; the rest is open or blocked. Stays in `proposals/` |
| **Implemented**           | Completed. Delete the doc and record it in `proposals/README.md`               |
| **Deferred**              | Postponed, may revisit later                                                   |
| **Rejected**              | Will not implement. Delete the doc; the rationale lives in the closing PR      |

## Naming Conventions

- Use `README.md` for folder entry points.
- Use UPPERCASE kebab-case for living topic files (e.g. `API-STABILITY.md`).
- Name files in `specs/` `YYYY-MM-DD-<topic>.md` in lowercase; a spec is dated because it records a design at the time it was written, not a living topic.
- Keep forward-looking design notes in `proposals/` so active guidance is not mixed with uncommitted work.
