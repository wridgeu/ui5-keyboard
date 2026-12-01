#!/usr/bin/env node

/**
 * Message-bundle invariants for both keyboard packages.
 *
 * Five things about `src/i18n/messagebundle*.properties` are invisible in review and
 * silent at runtime, so they are checked here rather than noticed later:
 *
 * 1. **ASCII only.** Every non-ASCII character is written as a `\\uXXXX` escape. A raw
 *    UTF-8 value looks correct in an editor and in a diff, and decodes to mojibake as
 *    soon as the bundle is served as anything but UTF-8: the UI5 twin loads it through
 *    `Properties.create` -> `LoaderExtensions.loadResource({dataType:"text"})`, which
 *    sets no charset, leaving the decoding to whatever the response declares. An ASCII
 *    bundle decodes identically under all of them. The failure lands in an ARIA
 *    announcement, which nothing on screen would show was wrong.
 * 2. **Key parity.** Every locale bundle declares exactly the keys of its package's
 *    default bundle. A missing key falls back to the untranslated default silently, and
 *    an orphan key is dead weight nothing will ever read.
 * 3. **Call-site coverage.** Every key a package's `src/` asks for by literal exists in
 *    that package's default bundle. `getText` takes a hardcoded English fallback and
 *    resolves with `bIgnoreKeyFallback`, so an undeclared key returns that fallback with
 *    no warning: an English suite cannot tell it apart from a translation, and invariant
 *    2 stays green because a key missing from the default bundle is equally missing from
 *    every locale. Every locale but English then gets untranslated text.
 * 4. **Twin value parity.** A key the two packages share carries the same value in the
 *    same locale. The twins ship parallel bundles, so a wording fix applied to one and
 *    forgotten in the other leaves the two keyboards saying different things - and every
 *    other guard stays green, because invariants 1-3 are per-package and
 *    `check-twin-drift.mjs` lists no i18n path. Compared over the INTERSECTION of keys:
 *    the two surfaces name a few things differently (`ARIA_CAPS_LOCK` against
 *    `KEY_CAPS_LOCK`), which is a naming difference rather than drift.
 * 5. **Manifest `supportedLocales` parity.** `packages/kiosk-keyboard/src/manifest.json`
 *    lists every shipped locale in `sap.ui5.library.i18n.supportedLocales` (matching
 *    the `messagebundle*.properties` files on disk). A newly added locale missing from
 *    `supportedLocales` is silently skipped by UI5 at runtime; a stale entry causes 404s.
 *
 * Values are otherwise NOT compared: locales differ from the default by definition, and
 * `{0}` placeholder counts are already load-bearing in the tests that assert the
 * rendered text.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const KIOSK_PKG = "kiosk-keyboard";
const WEBC_PKG = "kiosk-keyboard-webc";
const PACKAGES = [KIOSK_PKG, WEBC_PKG];
const DEFAULT_BUNDLE = "messagebundle.properties";

const errors = [];

/** Message bundles carry the default plus one file per locale; nothing else in the folder does. */
const isBundle = (name) => /^messagebundle.*\.properties$/.test(name);

/** The keys a bundle declares, in file order. Comment and blank lines are skipped. */
function readKeys(file) {
  const keys = [];
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    keys.push(trimmed.split("=", 1)[0]);
  }
  return keys;
}

/**
 * key -> value for one bundle. Values are compared as written, escapes and all, which
 * is exactly what a reviewer sees in the diff.
 */
function readEntries(file) {
  const entries = new Map();
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
    const split = trimmed.indexOf("=");
    if (split === -1) continue;
    entries.set(trimmed.slice(0, split), trimmed.slice(split + 1));
  }
  return entries;
}

/** Reports every line carrying a character a non-UTF-8 read would mangle. */
function checkAscii(file, relative) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    // Iterated by code point rather than matched: a regex for "outside ASCII" has to
    // name the control range, which the lint rules reject for good reasons of their own.
    const offending = [...line]
      .map((char) => ({ char, code: char.codePointAt(0) ?? 0 }))
      .filter(({ code }) => code > 0x7f);
    if (offending.length === 0) return;
    const escapes = [...new Set(offending.map(({ code }) => code))].map(
      (code) => `\\u${code.toString(16).padStart(4, "0")}`,
    );
    const raw = offending.map(({ char }) => char).join("");
    errors.push(`${relative}:${index + 1} carries raw non-ASCII (${raw}). Write it as ${escapes.join(" ")}.`);
  });
}

/**
 * Records every literal `getText("KEY", ...)` call in a source file into `found`,
 * including multiline calls, keyed by the first site that asked for it.
 *
 * Comment-only lines (`*` / `//`) are blanked before scanning so JSDoc examples do not
 * look like live requests. Dynamic calls (`getText(entry[0], ...)`) are deliberately
 * invisible here - their keys come from tables covered by the bundle parity invariant.
 *
 * @param {string} source full TypeScript/TSX source
 * @param {string} relPath `packages/<pkg>/<relative>`, recorded as where the key was first asked for
 * @param {Map<string, string>} found key -> first call site
 */
function collectFileKeys(source, relPath, found) {
  const sanitized = source
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      return trimmed.startsWith("*") || trimmed.startsWith("//") ? "" : line;
    })
    .join("\n");

  const re = /\bgetText\(\s*"([^"]+)"/g;
  for (const match of sanitized.matchAll(re)) {
    const key = match[1];
    if (!key || found.has(key)) continue;
    const lineNum = sanitized.slice(0, match.index).split("\n").length;
    found.set(key, `${relPath}:${lineNum}`);
  }
}

/**
 * Every key a package's `src/` asks for by literal. `src/generated/` is skipped: it is
 * build output, rebuilt from the bundle itself.
 *
 * @param {string} dir directory to walk, recursively
 * @param {string} pkg package name, for the reported path
 * @param {Map<string, string>} found key -> first call site
 * @returns {Map<string, string>} the same map
 */
function collectRequestedKeys(dir, pkg, found = new Map()) {
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const isSource = entry.name.endsWith(".ts") || entry.name.endsWith(".tsx");
    if (entry.isDirectory() || !isSource || entry.name.endsWith(".d.ts")) continue;
    const file = path.join(entry.parentPath, entry.name);
    const relative = path
      .relative(path.join(repoRoot, "packages", pkg), file)
      .split(path.sep)
      .join("/");
    if (relative.startsWith("src/generated/")) continue;
    collectFileKeys(readFileSync(file, "utf8"), `packages/${pkg}/${relative}`, found);
  }
  return found;
}

let bundleCount = 0;
let keyCount = 0;

for (const pkg of PACKAGES) {
  const dir = path.join(repoRoot, "packages", pkg, "src", "i18n");
  const bundles = readdirSync(dir).filter(isBundle);
  if (!bundles.includes(DEFAULT_BUNDLE)) {
    errors.push(`packages/${pkg}/src/i18n has no ${DEFAULT_BUNDLE} to compare the locales against.`);
    continue;
  }

  const expected = new Set(readKeys(path.join(dir, DEFAULT_BUNDLE)));
  keyCount += expected.size;

  for (const name of bundles) {
    const file = path.join(dir, name);
    const relative = `packages/${pkg}/src/i18n/${name}`;
    bundleCount++;
    checkAscii(file, relative);

    if (name === DEFAULT_BUNDLE) continue;
    const declared = new Set(readKeys(file));
    for (const key of expected) {
      if (!declared.has(key)) errors.push(`${relative} is missing "${key}", so that locale falls back to English.`);
    }
    for (const key of declared) {
      if (!expected.has(key)) errors.push(`${relative} declares "${key}", which ${DEFAULT_BUNDLE} does not.`);
    }
  }

  for (const [key, site] of collectRequestedKeys(path.join(repoRoot, "packages", pkg, "src"), pkg)) {
    if (expected.has(key)) continue;
    errors.push(
      `${site} asks for "${key}", which packages/${pkg}/src/i18n/${DEFAULT_BUNDLE} does not declare, so every locale gets the hardcoded fallback.`,
    );
  }
}

// Invariant 4: the shared keys agree across the twins, locale by locale.
let sharedCount = 0;
const i18nDir = (pkg) => path.join(repoRoot, "packages", pkg, "src", "i18n");
// The union of both listings, because a locale that exists in one twin only is the
// drift this checks for: enumerating from one side would never open the file that
// has no counterpart, and invariants 1-3 are per-package and would stay green.
const localeBundles = [...new Set(PACKAGES.flatMap((pkg) => readdirSync(i18nDir(pkg))))].filter(isBundle);
for (const name of localeBundles) {
  const absent = PACKAGES.filter((pkg) => !existsSync(path.join(i18nDir(pkg), name)));
  for (const pkg of absent) {
    errors.push(`packages/${pkg}/src/i18n/${name} is missing, so that locale exists in only one twin.`);
  }
  if (absent.length > 0) continue;
  const kioskEntries = readEntries(path.join(i18nDir(KIOSK_PKG), name));
  const webcEntries = readEntries(path.join(i18nDir(WEBC_PKG), name));
  for (const [key, value] of kioskEntries) {
    const twin = webcEntries.get(key);
    if (twin === undefined) continue;
    if (name === DEFAULT_BUNDLE) sharedCount++;
    if (twin === value) continue;
    errors.push(
      `"${key}" differs between the twins in ${name}: ${KIOSK_PKG} has "${value}", ${WEBC_PKG} has "${twin}". ` +
        `A wording change has to land in both bundles.`,
    );
  }
}

// Invariant 5: packages/kiosk-keyboard/src/manifest.json supportedLocales matches
// the locale bundles on disk so UI5 loads every shipped locale and never 404s on a removed one.
const kioskManifestPath = path.join(repoRoot, "packages", KIOSK_PKG, "src", "manifest.json");
const kioskManifest = JSON.parse(readFileSync(kioskManifestPath, "utf8"));
const declaredLocales = kioskManifest?.["sap.ui5"]?.library?.i18n?.supportedLocales;
const expectedLocales = new Set(
  readdirSync(i18nDir(KIOSK_PKG))
    .filter(isBundle)
    .map((name) => {
      const match = /^messagebundle(?:_(.+))?\.properties$/.exec(name);
      return match?.[1] ?? "";
    }),
);
if (!Array.isArray(declaredLocales)) {
  errors.push(`packages/${KIOSK_PKG}/src/manifest.json is missing sap.ui5.library.i18n.supportedLocales.`);
} else {
  const actualLocales = new Set(declaredLocales);
  const missing = [...expectedLocales].filter((locale) => !actualLocales.has(locale));
  const extra = [...actualLocales].filter((locale) => !expectedLocales.has(locale));
  if (missing.length > 0 || extra.length > 0) {
    errors.push(
      `packages/${KIOSK_PKG}/src/manifest.json supportedLocales (${JSON.stringify([...actualLocales])}) ` +
        `does not match the bundles in src/i18n (${JSON.stringify([...expectedLocales])}).`,
    );
  }
}

if (errors.length > 0) {
  console.error(`Message-bundle check failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `Message bundles in order (${bundleCount} bundles, ${keyCount} keys, all ASCII; ${sharedCount} shared keys agree across the twins).`,
);
