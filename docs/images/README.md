# Documentation Screenshots

All screenshots embedded in the root and package READMEs live in this folder:

| Prefix                | Used in                                                                       | Generator                          |
| --------------------- | ----------------------------------------------------------------------------- | ---------------------------------- |
| `kiosk-inline-wide-*` | `README.md`, `packages/kiosk-keyboard/README.md`                              | `npm run test:kiosk:e2e:docs`      |
| `webc-*`              | `packages/kiosk-keyboard-webc/README.md`                                      | `npm run test:kiosk-webc:e2e:docs` |
| `key-type-*`          | `packages/kiosk-keyboard/README.md`, `packages/kiosk-keyboard-webc/README.md` | `npm run test:kiosk-webc:e2e:docs` |

## Regenerate Images

From the repository root:

```bash
npm run test:kiosk:e2e:docs
npm run test:kiosk-webc:e2e:docs
```

- **`test:kiosk:e2e:docs`** starts a local UI5 server on port `8085`, opens the visual test page for each Horizon theme (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`), and captures the inline full-size keyboard (`packages/kiosk-keyboard/test/e2e/readme-screenshots.spec.ts`).
- **`test:kiosk-webc:e2e:docs`** starts a local Vite server on port `8087`, opens `test/pages/key-style-demo.html`, and captures the framed QWERTY theme previews, numpad/numeric layouts, and the default/modifier key-type pair at rest and hovered (`packages/kiosk-keyboard-webc/test/e2e/readme-screenshots.spec.ts`).

## Capture Settings & Rationale

- **2x device scale factor:** Captures render at 2x so HiDPI displays scale the images down rather than up.
- **`--disable-lcd-text`:** Forces grayscale antialiasing in Chromium. Subpixel antialiasing tints glyph edges red and blue for an assumed LCD, which otherwise survives into PNGs as stray colour on keycap letters (most visible in `sap_horizon_hcb` and `sap_horizon_hcw`). Configured in each package's `playwright.docs.config.ts`.
- **`pointer-events: none` for at-rest captures:** Playwright's element screenshot places a virtual pointer that can land on a descendant key and trigger `:hover`. Disabling pointer events avoids non-deterministic hover colours; the two `*-hover.png` captures re-enable it and hover deliberately.
- **Font settling (`document.fonts.ready` + 2 rAFs):** In the webc capture, waiting for the swapped theme stylesheet and the `72` webfont to settle prevents sub-pixel layout churn across runs.
- **Separate from visual regression runs:** Both packages keep `readme-screenshots.spec.ts` out of `playwright.config.ts` because 2x scale and `--disable-lcd-text` differ from the settings used for committed visual baselines under `test/e2e/__baselines__`.
