import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDistPackageJson, buildIndexDts } from "./stage-dist-package.mjs";

const HOTKEYS_CONFIG = {
  resourceSegments: ["resources", "ui5", "hotkeys"],
  modulePrefix: "ui5/hotkeys",
};

const KIOSK_CONFIG = {
  resourceSegments: ["resources", "ui5", "kiosk"],
  modulePrefix: "ui5/kiosk",
};

describe("stage-dist-package", () => {
  it("buildDistPackageJson strips scripts, devDependencies, and type:module while setting native dist entry points", () => {
    const staged = buildDistPackageJson(
      {
        name: "ui5-lib-hotkeys",
        version: "0.2.4",
        description: "Hotkeys",
        license: "MIT",
        type: "module",
        scripts: { build: "ui5 build", prepublishOnly: "exit 1" },
        devDependencies: { "@ui5/cli": "~4.0.63" },
        engines: { node: ">=20.19" },
      },
      HOTKEYS_CONFIG,
    );

    assert.equal(staged.name, "ui5-lib-hotkeys");
    assert.equal(staged.version, "0.2.4");
    assert.equal(staged.scripts, undefined);
    assert.equal(staged.devDependencies, undefined);
    assert.equal(staged.type, undefined);
    assert.equal(staged.main, "resources/ui5/hotkeys/library.js");
    assert.equal(staged.types, "index.d.ts");
    assert.deepEqual(staged.exports, {
      ".": {
        types: "./index.d.ts",
        default: "./resources/ui5/hotkeys/library.js",
      },
      "./package.json": "./package.json",
    });
    assert.deepEqual(staged.imports, {
      "#types/*": {
        types: "./resources/ui5/hotkeys/*.d.ts",
      },
    });
    assert.ok(Array.isArray(staged.files) && staged.files.includes(".ui5/build-manifest.json"));
  });

  it("buildIndexDts emits gen.d.ts references and conditional default re-exports", () => {
    const indexDts = buildIndexDts(
      KIOSK_CONFIG,
      [
        { name: "KioskKeyboard", hasDefaultExport: true },
        { name: "types", hasDefaultExport: false },
      ],
      ["CustomLayout.gen.d.ts", "KioskKeyboard.gen.d.ts"],
    );

    assert.equal(
      indexDts,
      [
        '/// <reference path="./resources/ui5/kiosk/CustomLayout.gen.d.ts" />',
        '/// <reference path="./resources/ui5/kiosk/KioskKeyboard.gen.d.ts" />',
        'declare module "ui5/kiosk/KioskKeyboard" {',
        '  export { default } from "#types/KioskKeyboard";',
        '  export * from "#types/KioskKeyboard";',
        "}",
        'declare module "ui5/kiosk/types" {',
        '  export * from "#types/types";',
        "}",
        "",
      ].join("\n"),
    );
  });
});
