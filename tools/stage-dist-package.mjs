// Stages `<package>/dist` as a publishable npm package root right after
// `ui5 build --clean-dest --create-build-manifest`.
//
// `dist/.ui5/build-manifest.json` stays byte-for-byte untouched as emitted by
// UI5 Tooling (`project.resources.configuration.paths.src === "resources"`).
// This script writes a publishable `dist/package.json` (no `scripts` or
// `devDependencies`, with `#types/*` subpath imports), copies `README.md`,
// `LICENSE`, and `CHANGELOG.md`, copies `src/` TypeScript sources for Go to
// Definition, emits `.d.ts` + `.d.ts.map` via TypeScript's compiler API,
// copies any `.gen.d.ts` interface augmentations alongside the emitted
// declarations, and writes the ambient `dist/index.d.ts` entry point.
//
// Usage (from a UI5 library workspace): node ../../tools/stage-dist-package.mjs
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import ts from "typescript";

const METADATA_FIELDS = [
  "name",
  "version",
  "description",
  "keywords",
  "author",
  "license",
  "repository",
  "bugs",
  "homepage",
  "publishConfig",
  "engines",
  "dependencies",
  "peerDependencies",
  "peerDependenciesMeta",
  "optionalDependencies",
];

const PACKAGE_DOCS = ["README.md", "LICENSE", "CHANGELOG.md"];

const DIST_FILES = [
  ".ui5/build-manifest.json",
  "resources/**/*",
  "index.d.ts",
  "src/**/*",
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
];

const PRIVATE_TYPES_PREFIX = "#types";

/**
 * @typedef {{
 *   resourceSegments: readonly string[];
 *   modulePrefix: string;
 * }} LibraryConfig
 */

/** @type {Record<string, LibraryConfig>} */
const LIBRARY_CONFIGS = {
  "ui5-lib-hotkeys": {
    resourceSegments: ["resources", "ui5", "hotkeys"],
    modulePrefix: "ui5/hotkeys",
  },
  "ui5-lib-kiosk-keyboard": {
    resourceSegments: ["resources", "ui5", "kiosk"],
    modulePrefix: "ui5/kiosk",
  },
};

/**
 * @typedef {{ name: string; hasDefaultExport: boolean }} PublicModuleExportInfo
 */

/**
 * Derive the publishable `dist/package.json` from the workspace `package.json`.
 * Omits workspace `scripts`, `devDependencies`, and `"type": "module"` (UI5 AMD
 * bundles are not Node ESM, and omitting `"type": "module"` allows Node16/NodeNext
 * consumers to follow extensionless relative imports inside emitted `.d.ts` files).
 *
 * @param {Record<string, unknown>} sourcePkg
 * @param {LibraryConfig} config
 * @returns {Record<string, unknown>}
 */
export function buildDistPackageJson(sourcePkg, config) {
  /** @type {Record<string, unknown>} */
  const staged = {};
  for (const field of METADATA_FIELDS) {
    if (sourcePkg[field] !== undefined) {
      staged[field] = structuredClone(sourcePkg[field]);
    }
  }

  const resourceBase = config.resourceSegments.join("/");
  staged.main = `${resourceBase}/library.js`;
  staged.types = "index.d.ts";
  staged.exports = {
    ".": {
      types: "./index.d.ts",
      default: `./${resourceBase}/library.js`,
    },
    "./package.json": "./package.json",
  };
  staged.imports = {
    [`${PRIVATE_TYPES_PREFIX}/*`]: {
      types: `./${resourceBase}/*.d.ts`,
    },
  };
  staged.files = [...DIST_FILES];

  return staged;
}

/**
 * Build the ambient `dist/index.d.ts` entry point declaring each public UI5
 * module via `#types/*` subpath imports and referencing any `.gen.d.ts`
 * augmentations emitted by `@ui5/ts-interface-generator`.
 *
 * @param {LibraryConfig} config
 * @param {readonly PublicModuleExportInfo[]} modules
 * @param {readonly string[]} genDtsRelPaths
 * @returns {string}
 */
export function buildIndexDts(config, modules, genDtsRelPaths) {
  /** @type {string[]} */
  const lines = [];
  const resourceBase = config.resourceSegments.join("/");
  for (const relPath of genDtsRelPaths) {
    lines.push(`/// <reference path="./${resourceBase}/${relPath}" />`);
  }
  for (const mod of modules) {
    lines.push(`declare module "${config.modulePrefix}/${mod.name}" {`);
    if (mod.hasDefaultExport) {
      lines.push(`  export { default } from "${PRIVATE_TYPES_PREFIX}/${mod.name}";`);
    }
    lines.push(`  export * from "${PRIVATE_TYPES_PREFIX}/${mod.name}";`);
    lines.push("}");
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Recursively copy all `.ts` files (including `.d.ts` / `.gen.d.ts`) from
 * `sourceDir` into `targetDir`, preserving relative structure.
 *
 * @param {string} sourceDir
 * @param {string} targetDir
 * @returns {string[]} Sorted absolute paths of copied files
 */
function copyTypeScriptSources(sourceDir, targetDir) {
  /** @type {string[]} */
  const copied = [];
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const srcPath = path.join(sourceDir, entry.name);
    const destPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied.push(...copyTypeScriptSources(srcPath, destPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      mkdirSync(path.dirname(destPath), { recursive: true });
      copyFileSync(srcPath, destPath);
      copied.push(destPath);
    }
  }
  return copied.toSorted();
}

/**
 * Format TypeScript diagnostics into a concise human-readable error message.
 *
 * @param {readonly ts.Diagnostic[]} diagnostics
 * @returns {string}
 */
function formatDiagnostics(diagnostics) {
  return diagnostics
    .map((diagnostic) => {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
      if (!diagnostic.file || diagnostic.start === undefined) {
        return message;
      }
      const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
      return `${diagnostic.file.fileName}(${line + 1},${character + 1}): TS${diagnostic.code}: ${message}`;
    })
    .join("\n");
}

/**
 * Emit `.d.ts` and `.d.ts.map` files from staged `dist/src/*.ts` using
 * TypeScript's compiler API and inspect public modules with the TypeChecker
 * to determine default exports.
 *
 * @param {{
 *   distDir: string;
 *   rootFiles: string[];
 *   config: LibraryConfig;
 * }} input
 * @returns {{ publicModules: PublicModuleExportInfo[]; genDtsRelPaths: string[] }}
 */
export function emitDeclarations({ distDir, rootFiles, config }) {
  const resolvedDistDir = path.resolve(distDir);
  const distSrcDir = path.join(resolvedDistDir, "src");
  const distResourcesDir = path.join(resolvedDistDir, ...config.resourceSegments);
  mkdirSync(distResourcesDir, { recursive: true });

  const repoNodeModules = path.resolve(import.meta.dirname, "..", "node_modules");
  /** @type {ts.CompilerOptions} */
  const compilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    strictPropertyInitialization: false,
    skipLibCheck: true,
    allowUmdGlobalAccess: true,
    esModuleInterop: true,
    forceConsistentCasingInFileNames: true,
    resolveJsonModule: true,
    declaration: true,
    declarationMap: true,
    emitDeclarationOnly: true,
    rootDir: distSrcDir,
    outDir: distResourcesDir,
    paths: {
      [`${config.modulePrefix}/*`]: [path.join(distSrcDir, "*")],
    },
    types: ["@openui5/types"],
    typeRoots: [path.join(repoNodeModules, "@types"), repoNodeModules],
  };

  const program = ts.createProgram(rootFiles, compilerOptions);
  const emitResult = program.emit();
  const diagnostics = [...ts.getPreEmitDiagnostics(program), ...emitResult.diagnostics];
  if (diagnostics.length > 0 || emitResult.emitSkipped) {
    throw new Error(`TypeScript declaration emit failed:\n${formatDiagnostics(diagnostics)}`);
  }

  const sortedFiles = rootFiles.toSorted((a, b) => {
    const relA = path.relative(distSrcDir, a).split(path.sep).join("/");
    const relB = path.relative(distSrcDir, b).split(path.sep).join("/");
    return relA.localeCompare(relB, "en");
  });

  /** @type {string[]} */
  const genDtsRelPaths = [];
  for (const file of sortedFiles) {
    const relPosix = path.relative(distSrcDir, file).split(path.sep).join("/");
    if (relPosix.endsWith(".gen.d.ts")) {
      const destPath = path.join(distResourcesDir, ...relPosix.split("/"));
      mkdirSync(path.dirname(destPath), { recursive: true });
      copyFileSync(file, destPath);
      genDtsRelPaths.push(relPosix);
    }
  }

  const checker = program.getTypeChecker();
  /** @type {PublicModuleExportInfo[]} */
  const publicModules = [];

  for (const file of sortedFiles) {
    const relPosix = path.relative(distSrcDir, file).split(path.sep).join("/");
    if (relPosix.startsWith("internal/") || relPosix.endsWith(".d.ts")) {
      continue;
    }
    const moduleName = relPosix.replace(/\.ts$/, "");
    const dtsPath = path.join(distResourcesDir, ...`${moduleName}.d.ts`.split("/"));
    const mapPath = path.join(distResourcesDir, ...`${moduleName}.d.ts.map`.split("/"));
    if (!existsSync(dtsPath) || !existsSync(mapPath)) {
      throw new Error(`Missing expected declaration or map for public module "${moduleName}"`);
    }

    const sourceFile = program.getSourceFile(file);
    if (!sourceFile) {
      throw new Error(`Could not locate source file in program for public module "${moduleName}"`);
    }
    const moduleSymbol = checker.getSymbolAtLocation(sourceFile);
    if (!moduleSymbol) {
      throw new Error(`Expected an external module in "${relPosix}"`);
    }
    const exports = checker.getExportsOfModule(moduleSymbol);
    const hasDefaultExport = exports.some((symbol) => symbol.getName() === "default");
    publicModules.push({ name: moduleName, hasDefaultExport });
  }

  return { publicModules, genDtsRelPaths };
}

/**
 * Stage `dist/` inside `packageRoot` as a self-contained npm package root
 * without modifying `dist/.ui5/build-manifest.json`.
 *
 * @param {string} packageRoot
 */
export function stageDistPackage(packageRoot) {
  const resolvedPackageRoot = path.resolve(packageRoot);
  const distDir = path.join(resolvedPackageRoot, "dist");
  const manifestPath = path.join(distDir, ".ui5", "build-manifest.json");
  if (!statSync(manifestPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Expected native UI5 build manifest at ${manifestPath}`);
  }

  const manifestBefore = readFileSync(manifestPath);

  const sourcePkg = JSON.parse(readFileSync(path.join(resolvedPackageRoot, "package.json"), "utf8"));
  if (!sourcePkg || typeof sourcePkg !== "object" || typeof sourcePkg.name !== "string") {
    throw new Error(`Invalid package.json at ${path.join(resolvedPackageRoot, "package.json")}`);
  }

  const config = LIBRARY_CONFIGS[sourcePkg.name];
  if (!config) {
    throw new Error(`No UI5 library staging config registered for "${sourcePkg.name}"`);
  }

  const distPkg = buildDistPackageJson(sourcePkg, config);
  writeFileSync(path.join(distDir, "package.json"), `${JSON.stringify(distPkg, null, 2)}\n`);

  for (const docFile of PACKAGE_DOCS) {
    copyFileSync(path.join(resolvedPackageRoot, docFile), path.join(distDir, docFile));
  }

  const distSrcDir = path.join(distDir, "src");
  rmSync(distSrcDir, { recursive: true, force: true });
  const copiedSources = copyTypeScriptSources(path.join(resolvedPackageRoot, "src"), distSrcDir);
  if (copiedSources.length === 0) {
    throw new Error(`No .ts files found under ${path.join(resolvedPackageRoot, "src")}`);
  }

  const { publicModules, genDtsRelPaths } = emitDeclarations({
    distDir,
    rootFiles: copiedSources,
    config,
  });
  writeFileSync(path.join(distDir, "index.d.ts"), buildIndexDts(config, publicModules, genDtsRelPaths));

  const manifestAfter = readFileSync(manifestPath);
  if (!manifestBefore.equals(manifestAfter)) {
    throw new Error("Native dist/.ui5/build-manifest.json was unexpectedly modified during staging");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  stageDistPackage(process.cwd());
}
