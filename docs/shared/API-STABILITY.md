# API Stability Policy

This repository ships three library packages:

- `ui5.hotkeys` - UI5 library for keyboard shortcut management
- `ui5.kiosk` - UI5 library providing a virtual keyboard control
- `kiosk-keyboard-webc` - Native web component variant of the kiosk keyboard, built on UI5 Web Components

The public API contract is intentionally small. Anything outside that contract may change without a semver-stable compatibility guarantee.

## Versioning Before 1.0

All three packages are versioned by release-please with `bump-minor-pre-major` (see `release-please-config.json`). While a package is below 1.0, a breaking change to the stable surface below bumps the **minor** version rather than the major, the same bump a `feat` commit gets, and a `fix` bumps the patch. Any `0.x` minor release may therefore break; a patch release does not. npm's caret range already treats `0.x` that way, so `^0.1.0` accepts `0.1.9` but not `0.2.0`. From 1.0 on, breaking changes bump the major version as usual.

## Stable Consumer API

### `ui5.hotkeys`

Use these imports for application code:

- `ui5/hotkeys/HotkeyManager`
- `ui5/hotkeys/RegistrationGroup`
- `ui5/hotkeys/KeyStateTracker` (type import; construct via `manager.getKeyStateTracker()`)
- `ui5/hotkeys/HotkeyRecorder` (type import; construct via `manager.createRecorder()`)
- `ui5/hotkeys/format`
- `ui5/hotkeys/library`
- `ui5/hotkeys/types`

### `ui5.kiosk`

Use these imports for application code:

- `ui5/kiosk/KioskKeyboard`
- `ui5/kiosk/CustomLayout` - one layout and everything that belongs with it, for the control's `customLayouts` aggregation
- `ui5/kiosk/library`
- `ui5/kiosk/types`
- type-only helper export `KioskKeyboardDomContract` from `ui5/kiosk/KioskKeyboard`
- `ui5/kiosk/layouts/*` - individual layout-definition modules (e.g. `layouts/qwerty`, `layouts/ja-kana`); import the data to compose custom layouts and pass as a `CustomLayout`'s `rows` (built-ins are already bundled)
- `ui5/kiosk/layouts/fkey-row` - stable shared row for custom layout composition
- `ui5/kiosk/layouts/fkey-row-compact` - the same twelve function keys as two rows of six, for keyboards too narrow to seat them on one line
- `ui5/kiosk/layouts/nav-row` - stable shared row for custom layout composition
- `ui5/kiosk/layouts/nav-row-compact` - the same eight nav keys as two rows of four, for keyboards too narrow to seat them on one line
- `ui5/kiosk/middleware/*` - individual middleware-factory modules (e.g. `middleware/kana-dakuten`, `middleware/hangul-compose`); import the factory to supply custom middleware as a `CustomLayout`'s `middleware` (built-ins are already bundled)

`ui5/kiosk/library` re-exports the built-in `LATIN_DIACRITIC_VARIANTS` table and the `VariantTable` type, for inspecting the defaults; a `variants` table merges onto them per base letter, so extending them needs no spread. It also exports the `KeyboardLayout`, `KeyboardType`, `MobileKeyboard`, `FKeyMode`, `LayoutChangeReason`, `LayoutRole` and `LayoutFacet` enums, the `KeyName` and `NativeDispatchableKeyNames` constants, and the `ControlID`, `LayoutRows` and `VariantOverrideTable` property types. The module and those exported names are stable, the table's contents are additive: a minor release may add entries, while removing or reordering existing ones is breaking.

Customization is per control via the `customLayouts` aggregation of `ui5.kiosk.CustomLayout` elements, plus the `defaultVariants` property for the accent table applied under every layout. The static surface carries no layout registration:

- `getRegisteredLayout` / `getRegisteredLayoutNames` / `isBuiltInLayout` / `isSecondaryLayout`
- `composeLayout` - splices built-in layouts (by name) and row arrays into one layout, for a `CustomLayout`'s `rows`
- `getLocaleLayout`
- `getKeyIcon` and the `SPECIAL_KEY_ICONS` map - default icon for a special key value
- `setI18nResolver`
- `setGlobalTargetResolver` / `getGlobalTargetResolver` - global resolver for locating native inputs, typed by `TargetResolver` from `ui5/kiosk/types`

Stable runtime hooks on the `KioskKeyboard` class include:

- Public instance methods documented in the package README (for example `show`, `close`, `refreshResponsiveState`)
- `KioskKeyboard.DOM` - read-only selector/class contract for tests and DOM assertions

### `kiosk-keyboard-webc`

The stable consumer surface consists of the package entry points and the `<kiosk-keyboard>` and `<kiosk-keyboard-custom-layout>` custom elements:

- `kiosk-keyboard-webc/bundle` - ESM entry point that registers the custom elements, all built-in layouts, and middleware; re-exports the classes and public types
- `kiosk-keyboard-webc` - bare component class with all built-in layouts and middleware; prefer the bundle entry for most use cases
- `kiosk-keyboard-webc/CustomLayout` - the `<kiosk-keyboard-custom-layout>` element, one layout and everything that belongs with it, for the host's `customLayouts` slot
- `kiosk-keyboard-webc/Assets` - supported companion entry for theme and i18n registration when consuming the bare class
- `kiosk-keyboard-webc/layouts/*` - individual layout-definition modules (e.g. `layouts/qwerty`, `layouts/ja-kana`); import the data to compose custom layouts and pass as a custom layout's `rows` (built-ins are already bundled)
- `kiosk-keyboard-webc/layouts/fkey-row` - stable shared row for custom layout composition
- `kiosk-keyboard-webc/layouts/fkey-row-compact` - the same twelve function keys as two rows of six, for keyboards too narrow to seat them on one line
- `kiosk-keyboard-webc/layouts/nav-row` - stable shared row for custom layout composition
- `kiosk-keyboard-webc/layouts/nav-row-compact` - the same eight nav keys as two rows of four, for keyboards too narrow to seat them on one line
- `kiosk-keyboard-webc/middleware/*` - individual middleware-factory modules (e.g. `middleware/kana-dakuten`, `middleware/hangul-compose`); import the factory to supply custom middleware as a custom layout's `middleware` (built-ins are already bundled)
- `kiosk-keyboard-webc/variants` - the built-in `LATIN_DIACRITIC_VARIANTS` table and the `VariantTable` type, for inspecting the defaults; a `variants` table merges onto them per base letter, so extending them needs no spread. `VariantTable` is also re-exported from the element module and the bundle entry

For `kiosk-keyboard-webc/variants`, the module and those exported names are stable, the table's contents are additive: a minor release may add entries, while removing or reordering existing ones is breaking.

Stable exports from the bundle entry:

- `KioskKeyboard` class (custom element, tag `<kiosk-keyboard>`)
- `CustomLayout` class (custom element, tag `<kiosk-keyboard-custom-layout>`)
- Enum exports: `FKeyMode`, `KeyboardType`, `LayoutChangeReason`, `LayoutFacet`, `LayoutRole`, `MobileKeyboard`
- Type exports: `KioskKeyboardDomContract`, `KeyPressEventDetail`, `LayoutChangeEventDetail`, `KeyboardTypeChangeEventDetail`, `ActiveControlChangeEventDetail`, `OpenStateChangeEventDetail`, `KeyDefinition`, `KeyRow`, `LayoutDefinition`, `CustomLayoutSpec`, `KeyWidth`, `KeyType`, `SpecialKeyValue`, `CompositionMiddleware`, `I18nResolver`, `TargetResolver`, `VariantTable`

Customization is per element via the `customLayouts` slot of `<kiosk-keyboard-custom-layout>` elements, plus the `defaultVariants` property for the accent table applied under every layout. The static surface is read-only:

- `getRegisteredLayout` / `getRegisteredLayoutNames` / `isBuiltInLayout` / `isSecondaryLayout`
- `composeLayout` - splices built-in layouts (by name) and row arrays into one layout, for a custom layout's `rows`
- `getLocaleLayout`
- `setI18nResolver`

Additional stable runtime hooks on the class:

- Public instance methods documented in the package README (for example `show`, `close`, `refreshResponsiveState`)
- `KioskKeyboard.DOM` - read-only selector/class contract for tests and DOM assertions

## Internal Modules

### `ui5.hotkeys` and `ui5.kiosk`

Modules under `ui5/hotkeys/internal/*` and `ui5/kiosk/internal/*` are internal implementation details.

- They can change shape, behavior, and location.
- They can be removed without deprecation.
- They are not a supported integration surface.

Some non-`internal/*` modules are currently importable but non-stable. In `ui5.hotkeys`, this currently includes top-level utility/helper paths (`ui5/hotkeys/parse`, `ui5/hotkeys/match`, `ui5/hotkeys/platform`, `ui5/hotkeys/validate`, `ui5/hotkeys/constants`). Unless explicitly listed in the stable API above, treat them as advanced/unsupported. Higher-level implementation modules (for example `SequenceManager`) are consumed via `HotkeyManager` and are not part of the supported direct import surface.

For `ui5.kiosk`, `layouts/*` and `middleware/*` are stable consumer imports (listed under Stable Consumer API above); the internal composition helpers `ui5/kiosk/layouts/symbol-common` and `ui5/kiosk/layouts/default-layout` are not part of the stable surface.

### `kiosk-keyboard-webc`

Modules under `core/*` are internal implementation details. The same rules apply: they can change shape, behavior, and location without deprecation. The one carve-out is `core/latin-variants`, which is published through the `kiosk-keyboard-webc/variants` subpath and is stable at that import path (listed under Stable Consumer API above).

For `kiosk-keyboard-webc`, `layouts/*` and `middleware/*` are stable consumer imports (listed under Stable Consumer API above); the internal composition helpers `layouts/symbol-common` and `layouts/default-layout` are not part of the stable surface.

The `generated/*` directory (themes, i18n bundles) is build output and must never be imported directly.

## Maintainer Guidance

When adding new code:

- In the UI5 packages, put implementation-only modules in `src/internal/`.
- In `kiosk-keyboard-webc`, put implementation-only modules in `src/core/`.
- Keep stable exports and examples focused on the supported imports above.
- Prefer adding wrappers/facades rather than exposing low-level helpers directly.
