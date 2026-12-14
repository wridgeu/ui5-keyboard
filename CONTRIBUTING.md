# Contributing

Contributions are welcome. Whether you file a bug report, suggest a feature, or open a pull request, all input is appreciated.

## Getting Started

```bash
git clone https://github.com/wridgeu/ui5-keyboard.git
cd ui5-keyboard
npm install        # Installs all workspaces + applies dependency patches
npm run build      # Builds library dist/ artifacts
```

Requires **Node >= 24** and **npm >= 11.10.0** for development (Node 24 ships a satisfying npm). CI runs on Node 24. Published packages support Node >= 20.19, so library consumers are not required to be on Node 24.

## Reporting Issues

Use [GitHub Issues](https://github.com/wridgeu/ui5-keyboard/issues) to report bugs or request features. When filing a bug, include:

- Steps to reproduce
- Expected vs actual behavior
- UI5 version and browser (if relevant)

## Pull Requests

1. Fork the repo and create a branch from `main`.
2. Make your changes.
3. Run the full quality gate before submitting:

   ```bash
   npm run check
   ```

   This runs formatting, linting (`lint:ci`), UI5 linting, typechecking, the Node-only checks (patch regression, lint-plugin rules, the three twin-drift checks, the message-bundle check; described in [patches/README.md](./patches/README.md) and [tools/README.md](./tools/README.md)), the QUnit, Vitest and Web Test Runner suites, the package smoke check, the sequential e2e device matrix, and the FLP sandbox suite.

   The device-matrix half (`test:e2e:all-devices:sequential`) compares the committed visual baselines, so it fails on any OS other than the one they were generated on - see [End-to-end & visual tests](#end-to-end--visual-tests) below. CI compares none of them.

4. Open a PR against `main`.

## Commit Convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/) enforced by commitlint. Commit messages must follow the format:

```
<type>(scope): description
```

Common types:

| Type       | Purpose                   | Appears in changelog |
| ---------- | ------------------------- | -------------------- |
| `feat`     | New feature               | Yes                  |
| `fix`      | Bug fix                   | Yes                  |
| `refactor` | Code refactoring          | Yes                  |
| `perf`     | Performance improvement   | Yes                  |
| `docs`     | Documentation only        | No                   |
| `test`     | Adding or updating tests  | No                   |
| `chore`    | Maintenance / tooling     | No                   |
| `ci`       | CI/CD changes             | No                   |
| `style`    | Formatting, no code logic | No                   |

Scope is optional but encouraged. Use the package name (`hotkeys`, `kiosk`, `kiosk-webc`, `demo`) or a shared area (`deps`, `ci`, `tools`).

The rules are `@commitlint/config-conventional`'s. Three of them fail commits most often:

- The subject starts lowercase: `docs: add QA notes` passes, while `docs: QA notes` and `docs: Add notes` fail `subject-case`.
- The header and every body line stay within 100 characters.
- A breaking change carries `!` after the type or scope (`feat(kiosk)!: drop ...`) or a `BREAKING CHANGE:` footer. release-please picks the version bump from that marker, so an unmarked breaking change ships as an ordinary release.

## Releases

[release-please](https://github.com/googleapis/release-please) automates versioning, changelogs and publishing (`.github/workflows/release.yml`, configured by `release-please-config.json`):

1. Every push to `main` runs the full CI workflow, then release-please, which keeps one release pull request open. For each package it collects the unreleased `feat`, `fix`, `refactor` and `perf` commits into `CHANGELOG.md` and bumps the `package.json` version, and for the two UI5 libraries `sap.app.applicationVersion.version` in `src/manifest.json`.
2. Merging that pull request tags each changed package (`<package-name>-v<version>`, e.g. `ui5-lib-hotkeys-v0.2.0`) and creates its GitHub release.
3. A publish job per released package publishes with `--provenance --access public` using npm trusted publishing (OIDC, no token secret). For the two UI5 libraries, the job runs the build first and publishes `./packages/<pkg>/dist` (the staged native UI5 package root, guarded by a `prepublishOnly` check on the workspace `package.json`); for `kiosk-keyboard-webc`, `npm publish -w packages/kiosk-keyboard-webc` builds through `prepublishOnly`. Each package needs this repository's `release.yml` registered as its trusted publisher on npmjs.com.

Below 1.0 a breaking change bumps the minor version, not the major; see [Versioning Before 1.0](./docs/shared/API-STABILITY.md#versioning-before-10). To retry a failed publish, run the Release workflow manually with `force-publish`, which publishes all three packages whether or not release-please created a release.

## Code Quality

Git hooks run lint-staged and commitlint on staged files. They are wired natively through git's `core.hooksPath` (pointing at `.githooks/`), which the `prepare` script sets on `npm install`, so a fresh clone has no hooks until you run `npm install`. Bypass a hook with `git commit --no-verify`. CI runs the same checks plus the full test suite, so a skipped or missing local hook is still caught.

```bash
npm run fmt           # Format all files (oxfmt)
npm run lint          # Lint all packages (oxlint)
npm run lint:ui5      # UI5-specific linting
npm run typecheck     # TypeScript across all workspaces
npm test              # Core test suite (QUnit + kiosk desktop e2e + Vitest + Web Test Runner)
```

## End-to-end & visual tests

The UI5 QUnit suites run via `ui5-test-runner` (puppeteer backend; its chromium is fetched by `npm install`). The e2e and visual-regression suites run on `@playwright/test`. Those browsers are not installed by `npm install`, so run `npx playwright install chromium` once first. See [docs/shared/TESTING.md](./docs/shared/TESTING.md) for the full reference.

```bash
# Run the e2e/visual suite for a package (desktop project)
npm run test:kiosk:e2e
npm run test:kiosk-webc:e2e

# Run the full device matrix (desktop + phone-sm/md/lg + tablet)
npm run test:e2e:all-devices               # both packages, one after the other
npm run test:e2e:all-devices:sequential    # same, with one Playwright worker per package

# Debug interactively in the Playwright UI
npm run test:kiosk:e2e:open
npm run test:kiosk-webc:e2e:open

# Run a single spec or a single test by title (invoke the workspace script
# directly so the args forward to playwright)
npm run test:e2e -w packages/kiosk-keyboard -- focus.spec.ts
npm run test:e2e -w packages/kiosk-keyboard -- -g "stays open"

# Inspect the last run (baseline / actual / diff for failed snapshots)
npm run report:visual:kiosk
npm run report:visual:webc
```

Visual baselines live under each package's `test/e2e/__baselines__/<project>/` and are committed. When a visual change is intentional, regenerate the affected baselines with the `*:update` scripts (e.g. `npm run test:kiosk:e2e:update`, or `npm run test:e2e:update:all` for every package + device), then review the diff before committing. Baselines carry no platform suffix and are compared against the Chromium bundled with `@playwright/test` (pinned at the repo root): a baseline is only valid for the OS it was generated on, so regenerate on whatever platform runs the comparison.

## Project Structure

See [Project Structure](./README.md#project-structure) in the root README for the workspace layout, and the [Docs Index](./docs/README.md) for architecture deep-dives and design rationale.

### Dependency Layout

The rule is that a workspace declares everything its own scripts invoke. Anything a package runs is therefore re-declared in that workspace at the same pinned version as the root (`rimraf`, `@playwright/test`, `ui5-test-runner`, `start-server-and-test`, `@ui5/linter`, `@ui5/webcomponents-tools`); npm hoisting still resolves a single installed copy. Keep the two pins in step when bumping either: a `~` range hides the drift because both sides still resolve to the same hoisted version, right up until they do not.

What lives only at the root is what only root scripts and hooks invoke, plus one deliberate exception: the formatter and linter (`oxfmt`, `oxlint`), the commit-hook chain (`@commitlint/*`, `lint-staged`), the install-time patchers (`patch-package`, the patched `less-openui5`), the shared compiler and type packages (`@typescript/native`, which provides the `tsc` every workspace's `typecheck` and build runs, the `typescript` TS 6 API alias, and `@types/*`; workspaces declare no TypeScript of their own, see CLAUDE.md), and `puppeteer`, whose browser only the QUnit runner launches. Tooling unique to one package (`vite` / `vitest` and `@web/test-runner` for the web component) is declared only there.

`@openui5/types` is the one deliberate version split: the root and both libraries pin the 1.136 LTS they are built against, while `demo-app` pins the 1.149 its own `ui5.yaml` and `manifest.json` declare, so it installs a second copy under its own `node_modules`.

The e2e/visual suites use `@playwright/test` directly; the UI5 QUnit suites are harvested by `ui5-test-runner` using its puppeteer backend (chromium only: its bundled chromium is fetched on `npm install`, and unlike the playwright backend it does not try to install firefox/webkit, which hangs on CI). Always run `npm install` at the root after switching to a branch that changes dependencies; a workspace's own `node_modules` is not self-contained.

## Build Pipelines

The library packages build differently because they target different runtimes:

- **UI5 libraries** (`hotkeys`, `kiosk-keyboard`) are built by the UI5 CLI (`ui5 build --clean-dest --create-build-manifest`) and then staged into a publishable npm root by `tools/stage-dist-package.mjs`. `ui5-tooling-transpile` turns `src/*.ts` into `dist/resources/ui5/{namespace}/`, theming (LESS) and i18n (`.properties`) are handled natively, and staging emits `.d.ts`/`.d.ts.map` declarations plus the ambient `dist/index.d.ts` while leaving `dist/.ui5/build-manifest.json` untouched. `kiosk-keyboard` also runs `@ui5/ts-interface-generator` before the build to keep its committed `*.gen.d.ts` interfaces in sync (see [Generated files in version control](#generated-files-in-version-control)).
- **The web component** (`kiosk-keyboard-webc`) uses a multi-step UI5 Web Components build (`npm run build`): `ui5nps generate` converts source assets into TypeScript modules, `tsc` compiles, `vite build` produces the standalone bundle, and `generateAPI` emits the Custom Elements Manifest.

The full reference, including the asset code-generation data flow, the `ui5nps` script runner, the two distribution formats, tree-shaking/`sideEffects`, and the CEM, is in [docs/kiosk-webc/BUILD-PIPELINE.md](./docs/kiosk-webc/BUILD-PIPELINE.md).

### Generated files in version control

Both library packages generate code and make opposite calls on committing it, by one rule.

- **`kiosk-keyboard` commits its interfaces** (`src/KioskKeyboard.gen.d.ts` and `src/CustomLayout.gen.d.ts`, from `@ui5/ts-interface-generator`). Each control references its `$…Settings` type without importing it, so the IDE and a bare `tsc --noEmit` need the file before any build runs, and the package publishes `src/` to npm. Never hand-edit it; regenerate with `npm run generate -w packages/kiosk-keyboard` (wired to `prebuild` / `pretypecheck`).
- **`kiosk-keyboard-webc` gitignores its output** (`src/generated/`, from `ui5nps generate`). It is bulk machine output consumed via `import`s and rebuilt by every entry point, so committing it would only add noise and a drift surface.

The rule: commit a generated file when something reads it before the build runs (IDE, `tsc`, an npm consumer of `src/`); gitignore it when only the build consumes it. The wider JS/TS ecosystem splits the same way, committing types the typechecker needs up front (e.g. TanStack Router's `routeTree.gen.ts`) and regenerating build-only codegen. Decided in #150.

Committing costs two things, both guarded: drift (the #142/#143/#149 JSDoc-strip class) is caught by CI regenerating, staging, and running `git diff --cached --exit-code` over `src/**/*.gen.d.ts` (staging first so a never-committed file from a new control cannot pass unnoticed), with the generator pinned to verbose on both paths that rewrite the file (`generate --jsdoc verbose` and `ui5.yaml`'s `generateTsInterfacesJsDoc: verbose`); review noise is hidden by `.gitattributes` marking `*.gen.d.ts linguist-generated`.

## Questions

Open a [discussion or issue](https://github.com/wridgeu/ui5-keyboard/issues) if something is unclear.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
