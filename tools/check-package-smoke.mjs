// End-to-end packaging smoke check for all three published packages:
//   - ui5-lib-hotkeys (staged native UI5 dist root: packages/hotkeys/dist)
//   - ui5-lib-kiosk-keyboard (staged native UI5 dist root: packages/kiosk-keyboard/dist)
//   - kiosk-keyboard-webc (packages/kiosk-keyboard-webc)
//
// Packs real npm tarballs into an isolated temp directory outside the workspace,
// verifies archive contents and LICENSE parity, installs the UI5 library tarballs
// into an isolated consumer (no workspace links or source path aliases), verifies
// declaration maps, compiles strict TypeScript consumers under both Bundler and
// NodeNext, and runs a pure-JS UI5 CLI consumer (`ui5 ls --flat`
// and `ui5 build --include-dependency ...`) with no transpiler configured.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");

// npm sets npm_execpath for every script it runs; re-invoking that CLI with the
// current Node binary is the only spawn path that works with shell:false, because
// spawning `npm.cmd` directly throws EINVAL on Windows (Node's CVE-2024-27980
// hardening).
const rawNpmExecPath = process.env.npm_execpath;
if (!rawNpmExecPath) {
  console.error("npm_execpath is not set: run this through `npm run test:packages:smoke`, not with `node` directly.");
  process.exit(1);
}
const npmExecPath = rawNpmExecPath;

/**
 * Strip inherited npm workspace environment variables so `npm pack` / `npm install`
 * in an isolated temp directory never targets the monorepo root.
 *
 * @returns {NodeJS.ProcessEnv}
 */
function cleanNpmEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("npm_config_workspace")) {
      delete env[key];
    }
  }
  return env;
}

/**
 * Resolve a CLI bin entry from a package installed in the repo's node_modules.
 *
 * @param {string} packageName
 * @param {string} binName
 * @returns {string}
 */
function resolveInstalledBin(packageName, binName) {
  const pkgDir = path.join(repoRoot, "node_modules", ...packageName.split("/"));
  const pkgJson = JSON.parse(readFileSync(path.join(pkgDir, "package.json"), "utf8"));
  const relBin = typeof pkgJson.bin === "string" ? pkgJson.bin : pkgJson.bin?.[binName];
  if (typeof relBin !== "string") {
    throw new Error(`Could not resolve bin "${binName}" from ${packageName}/package.json`);
  }
  return path.resolve(pkgDir, relBin);
}

/**
 * Pack a package directory into `packDest` and return `{ filename, tarballPath, files }`.
 *
 * @param {string} packageDir
 * @param {string} packDest
 * @returns {{ name: string; filename: string; tarballPath: string; files: { path: string }[] }}
 */
function packRealTarball(packageDir, packDest) {
  const output = execFileSync(
    process.execPath,
    [npmExecPath, "pack", "--ignore-scripts", "--json", "--pack-destination", packDest],
    { cwd: packageDir, env: cleanNpmEnv(), encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const parsed = JSON.parse(output);
  if (!Array.isArray(parsed) || parsed.length !== 1 || !parsed[0]) {
    throw new Error(`Unexpected npm pack JSON output for ${packageDir}`);
  }
  const entry = parsed[0];
  return {
    name: entry.name,
    filename: entry.filename,
    tarballPath: path.join(packDest, entry.filename),
    files: entry.files,
  };
}

const packages = [
  {
    name: "ui5-lib-hotkeys",
    workspace: "packages/hotkeys",
    packDir: "packages/hotkeys/dist",
    requiredFiles: [
      "LICENSE",
      "README.md",
      "CHANGELOG.md",
      "package.json",
      ".ui5/build-manifest.json",
      "index.d.ts",
      "src/HotkeyManager.ts",
      "resources/ui5/hotkeys/library.js",
      "resources/ui5/hotkeys/library-preload.js",
      "resources/ui5/hotkeys/HotkeyManager.d.ts",
      "resources/ui5/hotkeys/HotkeyManager.d.ts.map",
    ],
    forbiddenFiles: ["ui5.yaml", "dist/.ui5/build-manifest.json"],
  },
  {
    name: "ui5-lib-kiosk-keyboard",
    workspace: "packages/kiosk-keyboard",
    packDir: "packages/kiosk-keyboard/dist",
    requiredFiles: [
      "LICENSE",
      "README.md",
      "CHANGELOG.md",
      "package.json",
      ".ui5/build-manifest.json",
      "index.d.ts",
      "src/KioskKeyboard.ts",
      "src/KioskKeyboard.gen.d.ts",
      "src/CustomLayout.gen.d.ts",
      "resources/ui5/kiosk/library.js",
      "resources/ui5/kiosk/library-preload.js",
      "resources/ui5/kiosk/KioskKeyboard.d.ts",
      "resources/ui5/kiosk/KioskKeyboard.d.ts.map",
      "resources/ui5/kiosk/KioskKeyboard.gen.d.ts",
      "resources/ui5/kiosk/CustomLayout.gen.d.ts",
      "resources/ui5/kiosk/i18n/messagebundle.properties",
      "resources/ui5/kiosk/i18n/messagebundle_de.properties",
      "resources/ui5/kiosk/themes/base/library.css",
      "resources/ui5/kiosk/themes/sap_horizon/library.css",
    ],
    forbiddenFiles: ["ui5.yaml", "dist/.ui5/build-manifest.json"],
  },
  {
    name: "kiosk-keyboard-webc",
    workspace: "packages/kiosk-keyboard-webc",
    packDir: "packages/kiosk-keyboard-webc",
    requiredFiles: [
      "LICENSE",
      "README.md",
      "dist/Assets.js",
      "dist/Assets.d.ts",
      "dist/KioskKeyboard.js",
      "dist/KioskKeyboard.d.ts",
      "dist/CustomLayout.js",
      "dist/CustomLayout.d.ts",
      "dist/bundle.esm.js",
      "dist/bundle.esm.d.ts",
      "dist/core/latin-variants.js",
      "dist/core/latin-variants.d.ts",
      "dist/layouts/qwerty.js",
      "dist/layouts/qwerty.d.ts",
      "dist/middleware/hangul-compose.js",
      "dist/middleware/hangul-compose.d.ts",
      "dist/custom-elements.json",
      "dist/kiosk-keyboard.bundle.js",
      // Only `generate` writes these, and `prebuild` deletes dist: without them
      // the published translations and theme parameters 404 at runtime.
      "dist/generated/assets/i18n/messagebundle_de.json",
      "dist/generated/assets/themes/sap_horizon/parameters-bundle.css.json",
    ],
    forbiddenFiles: [],
  },
];

/**
 * @param {string} packageName
 * @param {{ path: string }[]} files
 * @param {string[]} requiredFiles
 * @param {string[]} forbiddenFiles
 */
function assertTarballContents(packageName, files, requiredFiles, forbiddenFiles) {
  const packedFiles = new Set(files.map((file) => file.path));
  for (const requiredFile of requiredFiles) {
    if (!packedFiles.has(requiredFile)) {
      throw new Error(`${packageName} tarball is missing required file '${requiredFile}'.`);
    }
  }
  for (const forbiddenFile of forbiddenFiles) {
    if (packedFiles.has(forbiddenFile)) {
      throw new Error(`${packageName} tarball must not ship '${forbiddenFile}'.`);
    }
  }
}

const rootLicense = readFileSync(path.join(repoRoot, "LICENSE"), "utf8");

/**
 * @param {string} packageName
 * @param {string} packDir
 */
function assertLicenseMatchesRoot(packageName, packDir) {
  const packaged = readFileSync(path.join(repoRoot, packDir, "LICENSE"), "utf8");
  if (packaged !== rootLicense) {
    throw new Error(`${packageName} ships a LICENSE that differs from the repo root LICENSE. Re-copy the root file.`);
  }
}

/**
 * Walk `dir` recursively and verify every `.d.ts.map` resolves all its `sources`
 * to real files inside `packageRoot` (no absolute paths, no `file:`, no escapes).
 *
 * @param {string} packageRoot
 * @param {string} dir
 * @returns {number} Number of verified `.d.ts.map` files
 */
function verifyDeclarationMaps(packageRoot, dir) {
  const realPkgRoot = realpathSync(packageRoot);
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count += verifyDeclarationMaps(realPkgRoot, fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".d.ts.map")) {
      const map = JSON.parse(readFileSync(fullPath, "utf8"));
      if (!Array.isArray(map.sources) || map.sources.length === 0) {
        throw new Error(`Declaration map has no sources: ${fullPath}`);
      }
      for (const source of map.sources) {
        if (
          typeof source !== "string" ||
          path.isAbsolute(source) ||
          path.win32.isAbsolute(source) ||
          source.startsWith("file:")
        ) {
          throw new Error(`Declaration map ${fullPath} has non-relative source "${source}"`);
        }
        const resolved = path.resolve(path.dirname(fullPath), source);
        if (!existsSync(resolved)) {
          throw new Error(`Declaration map ${fullPath} points to missing source "${source}" (${resolved})`);
        }
        const realResolved = realpathSync(resolved);
        const rel = path.relative(realPkgRoot, realResolved);
        if (rel.startsWith("..") || path.isAbsolute(rel)) {
          throw new Error(`Declaration map ${fullPath} source escapes package root: ${realResolved}`);
        }
      }
      count += 1;
    }
  }
  return count;
}

const tempRoot = realpathSync(mkdtempSync(path.join(os.tmpdir(), "ui5-keyboard-pack-smoke-")));

try {
  const archivesDir = path.join(tempRoot, "archives");
  mkdirSync(archivesDir, { recursive: true });

  /** @type {Record<string, string>} */
  const tarballs = {};

  for (const pkg of packages) {
    assertLicenseMatchesRoot(pkg.name, pkg.packDir);
    const packed = packRealTarball(path.join(repoRoot, pkg.packDir), archivesDir);
    if (packed.name !== pkg.name) {
      throw new Error(`Expected packed name "${pkg.name}", got "${packed.name}"`);
    }
    assertTarballContents(pkg.name, packed.files, pkg.requiredFiles, pkg.forbiddenFiles);
    tarballs[pkg.name] = packed.tarballPath;
    process.stdout.write(`Verified tarball contents for ${pkg.name} (${packed.files.length} files).\n`);
  }

  // Install the two UI5 library tarballs into an isolated consumer outside the workspace.
  const consumerDir = path.join(tempRoot, "consumer");
  mkdirSync(consumerDir, { recursive: true });
  writeFileSync(
    path.join(consumerDir, "package.json"),
    JSON.stringify({ name: "isolated-ui5-consumer", version: "0.0.0", private: true, type: "module" }, null, 2),
  );

  const hotkeysTarball = tarballs["ui5-lib-hotkeys"];
  const kioskTarball = tarballs["ui5-lib-kiosk-keyboard"];
  if (!hotkeysTarball || !kioskTarball) {
    throw new Error("Missing packed tarball for ui5-lib-hotkeys or ui5-lib-kiosk-keyboard");
  }

  execFileSync(
    process.execPath,
    [
      npmExecPath,
      "install",
      "--workspaces=false",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      hotkeysTarball,
      kioskTarball,
    ],
    { cwd: consumerDir, env: cleanNpmEnv(), stdio: ["ignore", "pipe", "inherit"] },
  );

  // Verify staged package.json hygiene & declaration maps inside installed node_modules.
  for (const pkgName of ["ui5-lib-hotkeys", "ui5-lib-kiosk-keyboard"]) {
    const installedRoot = path.join(consumerDir, "node_modules", pkgName);
    const installedPkg = JSON.parse(readFileSync(path.join(installedRoot, "package.json"), "utf8"));
    if (installedPkg.scripts !== undefined || installedPkg.devDependencies !== undefined) {
      throw new Error(`${pkgName} shipped scripts or devDependencies in its published package.json`);
    }
    const mapCount = verifyDeclarationMaps(installedRoot, path.join(installedRoot, "resources"));
    if (mapCount === 0) {
      throw new Error(`${pkgName} installed no .d.ts.map files under resources/`);
    }
    process.stdout.write(`Verified ${mapCount} declaration maps for installed ${pkgName}.\n`);
  }

  // Strict TypeScript consumer compilation (Bundler + NodeNext, skipLibCheck: false).
  const consumerTs = [
    'import HotkeyManager from "ui5/hotkeys/HotkeyManager";',
    'import type { HotkeyManagerOptions } from "ui5/hotkeys/types";',
    'import type UIComponent from "sap/ui/core/UIComponent";',
    'import { ConflictBehavior, Platform } from "ui5/hotkeys/library";',
    'import { parseHotkey } from "ui5/hotkeys/parse";',
    'import { formatForDisplay } from "ui5/hotkeys/format";',
    'import KioskKeyboard from "ui5/kiosk/KioskKeyboard";',
    'import CustomLayout from "ui5/kiosk/CustomLayout";',
    'import { KeyboardLayout, LayoutChangeReason, LATIN_DIACRITIC_VARIANTS } from "ui5/kiosk/library";',
    'import qwerty from "ui5/kiosk/layouts/qwerty";',
    'import { createHangulComposeMiddleware } from "ui5/kiosk/middleware/hangul-compose";',
    "",
    "const manager = new HotkeyManager(Platform.Mac);",
    "const group = manager.createGroup();",
    'group.register("Mod+S", () => {}, { description: "Save", conflictBehavior: ConflictBehavior.Warn });',
    'const parsed = parseHotkey("Mod+S");',
    'const label: string = formatForDisplay("Mod+S");',
    "declare const component: UIComponent;",
    "const options: HotkeyManagerOptions = { component, platform: Platform.Mac, isPopoverBlocking: entry => !!entry };",
    "const owned = new HotkeyManager(options);",
    "owned.setActive(false);",
    "const active: boolean = owned.isActive();",
    'const override = owned.register("Alt+H", () => {}, { overrideNative: true });',
    "const priority: boolean = owned.getRegistrations()[0]!.overrideNative;",
    "// @ts-expect-error overrideNative is fixed at registration time",
    "override.setOptions({ overrideNative: false });",
    "void [active, priority];",
    "",
    'const custom = new CustomLayout({ name: "custom", rows: qwerty });',
    "const kb = new KioskKeyboard({ layout: KeyboardLayout.Qwerty, docked: true, customLayouts: [custom] });",
    "const activeLayout: string = kb.getLayout();",
    "kb.setDocked(false);",
    'kb.attachKeyPress((event) => { const key: string | undefined = event.getParameter("key"); void key; });',
    "const reason: LayoutChangeReason = LayoutChangeReason.Api;",
    "const mw = createHangulComposeMiddleware();",
    "void [parsed, label, activeLayout, reason, mw, LATIN_DIACRITIC_VARIANTS];",
    "",
    "// Negative checks: internal modules must not be importable by consumers.",
    "// @ts-expect-error TS2307 internal hotkeys module is not part of public surface",
    'import { parseSequenceSteps as _internalParse } from "ui5/hotkeys/internal/parse";',
    "// @ts-expect-error TS2307 internal kiosk module is not part of public surface",
    'import _internalLayoutState from "ui5/kiosk/internal/layout-state";',
    "// @ts-expect-error invalid setting type must be rejected by generated $KioskKeyboardSettings",
    'new KioskKeyboard({ docked: "not-a-boolean" });',
    "void [_internalParse, _internalLayoutState];",
    "",
  ].join("\n");
  writeFileSync(path.join(consumerDir, "consumer.ts"), consumerTs);

  const repoNodeModules = path.join(repoRoot, "node_modules");
  const consumerNodeModules = path.join(consumerDir, "node_modules");

  if (existsSync(path.join(consumerNodeModules, "@sapui5/types"))) {
    throw new Error("Installing the UI5 libraries pulled SAPUI5 types into the OpenUI5 consumer.");
  }
  const tsc = resolveInstalledBin("typescript", "tsc");

  for (const moduleResolution of ["Bundler", "NodeNext"]) {
    const tsconfigPath = path.join(consumerDir, `tsconfig.${moduleResolution.toLowerCase()}.json`);
    writeFileSync(
      tsconfigPath,
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            module: moduleResolution === "Bundler" ? "ESNext" : "NodeNext",
            moduleResolution,
            strict: true,
            noEmit: true,
            skipLibCheck: false,
            // Exposing the whole workspace here would hide leaked shell type references.
            typeRoots: [consumerNodeModules, path.join(repoNodeModules, "@types")],
            types: [
              path.join(repoNodeModules, "@openui5/types"),
              "jquery",
              "qunit",
              "ui5-lib-hotkeys",
              "ui5-lib-kiosk-keyboard",
            ],
          },
          files: ["consumer.ts"],
          include: ["node_modules/ui5-lib-hotkeys/resources/**/*.d.ts"],
        },
        null,
        2,
      ),
    );

    execFileSync(process.execPath, [tsc, "-p", tsconfigPath], { cwd: consumerDir, stdio: "inherit" });
    process.stdout.write(`Verified strict consumer types (${moduleResolution}).\n`);
  }

  // Pure-JS UI5 CLI consumer check (no ui5-tooling-transpile configured).
  const webappDir = path.join(consumerDir, "webapp");
  mkdirSync(webappDir, { recursive: true });
  writeFileSync(
    path.join(consumerDir, "ui5.yaml"),
    [
      'specVersion: "4.0"',
      "metadata:",
      "  name: isolated.js.consumer",
      "type: application",
      "framework:",
      "  name: OpenUI5",
      '  version: "1.136.18"',
      "  libraries:",
      "    - name: sap.ui.core",
      "    - name: sap.m",
      "    - name: themelib_sap_horizon",
      "",
    ].join("\n"),
  );
  writeFileSync(
    path.join(webappDir, "manifest.json"),
    JSON.stringify(
      {
        _version: "2.0.0",
        "sap.app": { id: "isolated.js.consumer", type: "application", applicationVersion: { version: "0.0.1" } },
        "sap.ui5": {
          dependencies: {
            minUI5Version: "1.136.0",
            libs: { "sap.ui.core": {}, "sap.m": {}, "ui5.hotkeys": {}, "ui5.kiosk": {} },
          },
        },
      },
      null,
      2,
    ),
  );
  writeFileSync(path.join(webappDir, "index.html"), "<!doctype html><html><body></body></html>\n");

  const ui5Bin = resolveInstalledBin("@ui5/cli", "ui5");
  const lsOutput = execFileSync(process.execPath, [ui5Bin, "ls", "--flat"], {
    cwd: consumerDir,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  if (!lsOutput.includes("ui5.hotkeys") || !lsOutput.includes("ui5.kiosk")) {
    throw new Error(`UI5 CLI failed to discover installed prebuilt libraries:\n${lsOutput}`);
  }

  execFileSync(
    process.execPath,
    [ui5Bin, "build", "--clean-dest", "--include-dependency", "ui5.hotkeys", "--include-dependency", "ui5.kiosk"],
    { cwd: consumerDir, stdio: "inherit" },
  );

  for (const expectedBuilt of [
    "dist/resources/ui5/hotkeys/library.js",
    "dist/resources/ui5/hotkeys/library-preload.js",
    "dist/resources/ui5/kiosk/library.js",
    "dist/resources/ui5/kiosk/library-preload.js",
    "dist/resources/ui5/kiosk/themes/sap_horizon/library.css",
  ]) {
    const builtPath = path.join(consumerDir, expectedBuilt);
    if (!existsSync(builtPath)) {
      throw new Error(`Pure-JS UI5 consumer build is missing expected prebuilt asset: ${expectedBuilt}`);
    }
  }
  process.stdout.write("Verified pure-JS UI5 CLI discovery and build reuse for ui5.hotkeys and ui5.kiosk.\n");
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
