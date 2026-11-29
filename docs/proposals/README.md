# Proposals

Forward-looking design notes that are not part of the current contract unless explicitly implemented. Each file carries a `> Status:` line near the top (see [Proposal Status Convention](../README.md#proposal-status-convention)).

## Active Proposals

| Proposal                                                    | Scope         | Status                                                                                   |
| ----------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------- |
| [CJK Glyph Centering](./CJK-GLYPH-CENTERING.md)             | Cross-cutting | Partially implemented; remaining horizontal centering & `ideographic-ink` work blocked   |
| [Custom Font Face](./CUSTOM-FONT-FACE.md)                   | Cross-cutting | Proposal                                                                                 |
| [Future Improvements](./FUTURE-IMPROVEMENTS.md)             | Cross-cutting | Deferred ideas not currently planned                                                     |
| [Error Handling and DX Consistency](./ERROR-HANDLING-DX.md) | Kiosk         | Partially implemented (diagnostics & warn-once shipped; throw policy / strict mode open) |
| [Tab and Done Keys](./TAB-AND-DONE-KEYS.md)                 | Kiosk         | Proposal, unimplemented                                                                  |

## Closed Proposals

When a proposal is implemented or rejected, delete the doc and record it below; the code and the closing PR are the source of truth.

**Implemented:**

- **Japanese and Arabic Layouts** (`ja-romaji`, `ja-kana`, `arabic`): implemented in both packages.
- **Icon + Text Keys** (dual icon/label on modifier and action keys): implemented via `--kiosk-keyboard-dual-*` CSS variables.
- **Composition Middleware** (script-specific input processing): implemented as a sealed built-in factory map (`kana-dakuten`, `hangul-compose`), with per-app middleware supplied through a custom layout's `middleware`.

**Superseded or Rejected:**

- **Layout Tree-Shaking** (split entry points for WebC): superseded. The main entry includes all built-in layouts; subpath imports remain for the bundle, `CustomLayout`, layouts, middleware, variants, and Assets (see [Subpath Imports (WebC)](../GLOSSARY.md#subpath-imports-webc)).
