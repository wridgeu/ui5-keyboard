import { describe, it, expect } from "vitest";

// Taken from the element module rather than from core/latin-variants, because the
// re-export at KioskKeyboard.ts is the route consumers use and nothing else in the
// suite exercises it. A type has no runtime presence, so there is nothing here to
// assert: the import itself is the guard, and `typecheck:kiosk-webc:test` fails on
// it the moment the re-export goes. The alias keeps the import from reading as dead.
import type { VariantTable } from "../../src/KioskKeyboard.js";

export type VariantTableIsReExported = VariantTable;

// Compile-time only, like the import above. Each `@ts-expect-error` fails
// `typecheck:kiosk-webc:test` if its line starts to compile, as it would once a
// resolver type loosens to `any`.
import type { I18nResolver, TargetResolver, VariantTable as BundleVariantTable } from "../../src/bundle.esm.js";
import type KioskKeyboardElement from "../../src/KioskKeyboard.js";

export type BundleVariantTableIsReExported = BundleVariantTable;

export const installTargetResolver = (kb: KioskKeyboardElement, resolver: TargetResolver): void =>
  kb.setTargetResolver(resolver);
export const installI18nResolver = (element: typeof KioskKeyboardElement, resolver: I18nResolver): void =>
  element.setI18nResolver(resolver);

// @ts-expect-error a target resolver returns a text field or null, not any element
export const returnsHost: TargetResolver = (el) => el;
// @ts-expect-error an i18n resolver returns text or undefined, not a number
export const returnsLength: I18nResolver = (_key, _locale, defaultText) => defaultText.length;

// The bundle entry boots the UI5 WC style engine, which reads
// `document.adoptedStyleSheets`. jsdom ships no constructable stylesheets, so
// the array is supplied here before the entry loads.
Object.defineProperty(document, "adoptedStyleSheets", { value: [], writable: true, configurable: true });

// Module-scope import: runs after the property is defined, and keeps the
// entry's transform cost out of the per-test timeout.
const bundle = await import("../../src/bundle.esm.js");

// Regression guard: the bundle entry is the documented consumption surface
// ("kiosk-keyboard-webc/bundle"), so the public value exports must be
// reachable from it, not only from the main KioskKeyboard entry.
describe("bundle.esm public surface", () => {
  it("re-exports both custom-element classes and the public enums", () => {
    expect(bundle.KioskKeyboard).toBeInstanceOf(Function);
    expect(bundle.CustomLayout).toBeInstanceOf(Function);
    expect(bundle.FKeyMode.Virtual).toBe("Virtual");
    expect(bundle.KeyboardType.Full).toBe("Full");
    expect(bundle.LayoutChangeReason.User).toBe("user");
    expect(bundle.MobileKeyboard.Auto).toBe("Auto");
    expect(bundle.LayoutFacet.Variants).toBe("Variants");
    expect(bundle.LayoutRole.Inherit).toBe("Inherit");
  });
});
