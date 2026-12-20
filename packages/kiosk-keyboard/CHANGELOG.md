# Changelog

## [0.4.0](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.3.0...ui5-lib-kiosk-keyboard-v0.4.0) (2026-12-20)


### Features

* **hotkeys:** native FLP/UI5 priority, lifecycle hardening, and modern FLP sandbox ([#380](https://github.com/wridgeu/ui5-keyboard/issues/380)) ([33905b0](https://github.com/wridgeu/ui5-keyboard/commit/33905b02f972a0d1e542bc5331a53ad3c4003dc3))

## [0.3.0](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.5...ui5-lib-kiosk-keyboard-v0.3.0) (2026-12-14)


### ⚠ BREAKING CHANGES

* ui5-lib-hotkeys and ui5-lib-kiosk-keyboard now publish their staged dist/ output as the npm package root. Deep static paths moved from dist/resources/ui5/{namespace} to resources/ui5/{namespace}, and ui5.yaml is no longer shipped in the published npm tarballs.

### Features

* publish native UI5 dist roots, emit declarations, and clean docs ([#376](https://github.com/wridgeu/ui5-keyboard/issues/376)) ([5998cdb](https://github.com/wridgeu/ui5-keyboard/commit/5998cdb1575d4eff8ff8821947faf566cc6c0dd6))

## [0.2.5](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.4...ui5-lib-kiosk-keyboard-v0.2.5) (2026-12-01)


### Bug Fixes

* address 2026-12-01 end-to-end repository review findings ([27c6a4f](https://github.com/wridgeu/ui5-keyboard/commit/27c6a4fff0d07edef58243d9305bbb6535ed7fec))
* **kiosk:** gate hidden keyboard delegation, scope middleware target, and prune fold diagnostics ([b0922ec](https://github.com/wridgeu/ui5-keyboard/commit/b0922ec4883b0fabee5e4c698157cbd522a0ac4e))

## [0.2.4](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.3...ui5-lib-kiosk-keyboard-v0.2.4) (2026-11-29)


### Bug Fixes

* address full repo review findings across hotkeys, kiosk, webc, demo, and tooling ([0e43666](https://github.com/wridgeu/ui5-keyboard/commit/0e436667ea41d820893692a46de387602f51ad78))
* **kiosk:** commit composition on close, sync middleware session state, and guard setLayout ([15a2113](https://github.com/wridgeu/ui5-keyboard/commit/15a211385c0cc8f1d3df85bf58aa82b834c42e84))
* **kiosk:** sync initial locale layout in init and strengthen composition/highlight tests ([0a60127](https://github.com/wridgeu/ui5-keyboard/commit/0a6012799ae2070a1b33845daf329fd96bb37154))


### Code Refactoring

* deduplicate target, highlight, and timer helpers and tighten focusout test ([cedd17d](https://github.com/wridgeu/ui5-keyboard/commit/cedd17defae29fc8395087b5eec71cc84bebc278))

## [0.2.3](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.2...ui5-lib-kiosk-keyboard-v0.2.3) (2026-11-24)


### Bug Fixes

* address repo-wide review findings across hotkeys, kiosk, webc, and CI ([67b0efa](https://github.com/wridgeu/ui5-keyboard/commit/67b0efa9bd3bafe88912a402e483248f9168c647))
* **kiosk:** pass shifted glyphs to composition middleware and list LayoutChangeReason in manifest ([34e805c](https://github.com/wridgeu/ui5-keyboard/commit/34e805cef5a5c183ca986ecec80063890434cbd4))

## [0.2.2](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.1...ui5-lib-kiosk-keyboard-v0.2.2) (2026-11-23)


### Code Refactoring

* **kiosk,webc:** define VariantTable in types.ts ([e41891b](https://github.com/wridgeu/ui5-keyboard/commit/e41891b0e72ea75f6de4728a4151d3a5fec16759))
* **kiosk,webc:** define VariantTable in types.ts ([cc89dc4](https://github.com/wridgeu/ui5-keyboard/commit/cc89dc42ce0b3c2ff61ad9a2d34e410232cc9e03))
* **kiosk,webc:** stop exporting resolveInputOrTextarea for tests ([6c45b70](https://github.com/wridgeu/ui5-keyboard/commit/6c45b7074709bf18278eeef263315c836888bc45))
* **kiosk,webc:** stop exporting resolveInputOrTextarea for tests ([c22e75c](https://github.com/wridgeu/ui5-keyboard/commit/c22e75cafd39db18fc0136466b7643abd97b9ef0))

## [0.2.1](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.2.0...ui5-lib-kiosk-keyboard-v0.2.1) (2026-11-22)


### Bug Fixes

* **auto-repeat:** honour a stop or restart issued from inside the repeat callback ([4e469e6](https://github.com/wridgeu/ui5-keyboard/commit/4e469e622d5e373e93f0641c1f3dd1b0849f8598))
* **hangul-compose:** end the composition when another writer changed the target ([9f484ed](https://github.com/wridgeu/ui5-keyboard/commit/9f484edc56345812a2cc115a0c0ea275edccc411))
* **kiosk:** abandon the accent popup when its surface changes ([c146af6](https://github.com/wridgeu/ui5-keyboard/commit/c146af6af56e8e446987ebcb8e331d810b6618f7))
* **kiosk:** end a press when a render seats another key under it ([c354baf](https://github.com/wridgeu/ui5-keyboard/commit/c354bafa3629e56b2468dc64aa143617c2807e94))
* **kiosk:** fire afterclose when an open docked keyboard is destroyed ([f3338e5](https://github.com/wridgeu/ui5-keyboard/commit/f3338e51bd369bc51ff40320e2f3982e50f15727))
* **kiosk:** gate every docked open path on one predicate ([6048b8a](https://github.com/wridgeu/ui5-keyboard/commit/6048b8a431ff7fc025d76c89e95199a568b83dd9))
* **kiosk:** ignore the F-key keydown the keyboard dispatched itself ([105bc37](https://github.com/wridgeu/ui5-keyboard/commit/105bc37d255617df8c6a889f647435091cde4382))
* **kiosk:** keep a re-rendered target's native keyboard suppressed ([df63c34](https://github.com/wridgeu/ui5-keyboard/commit/df63c34a393a3e318241e12428795f1be233c248))
* **kiosk:** keep the autoCompact verdict in LayoutState alone ([e7b8e2a](https://github.com/wridgeu/ui5-keyboard/commit/e7b8e2a9ab9479db536449e6c2c9d9998760a84c))
* **kiosk:** one press record per pointer, ended in one place ([a555b77](https://github.com/wridgeu/ui5-keyboard/commit/a555b775d822eb3ffbe636c5a6311e7871a7625c))
* **kiosk:** render the docked closed class from the open state ([f71ef29](https://github.com/wridgeu/ui5-keyboard/commit/f71ef295bba3c36b129e5298c7f1b0432ad80ed6))
* **kiosk:** state-machine and comment fixes from the audit ([6850596](https://github.com/wridgeu/ui5-keyboard/commit/6850596c690f2561f1aa597658f5b9f3e1220577))
* **twins:** auto-repeat and hangul-compose state fixes from the audit ([f753dc7](https://github.com/wridgeu/ui5-keyboard/commit/f753dc7b09ba01b9605c9ee129a307bffa5600b6))


### Code Refactoring

* **kiosk:** drop the suppression map's last-instance clear ([8f3204d](https://github.com/wridgeu/ui5-keyboard/commit/8f3204d36dc816e05695dc6a1b73da51a3ab9db5))
* **kiosk:** seed the locale layout in init without setting it twice ([09722af](https://github.com/wridgeu/ui5-keyboard/commit/09722afe653eed3ea0709f0e2b787ec6274fc66f))
* **kiosk:** walk the whole parent chain in keyboard-type detection ([20a19de](https://github.com/wridgeu/ui5-keyboard/commit/20a19de72b99ff8cc4b5cbac061c7bd06943fa81))

## [0.2.0](https://github.com/wridgeu/ui5-keyboard/compare/ui5-lib-kiosk-keyboard-v0.1.0...ui5-lib-kiosk-keyboard-v0.2.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* **keyboard:** `layoutChange` / `layout-change` no longer carry `requestedLayout` or `autoDetected`. Persist `layout` (the intent) where you persisted `requestedLayout`; read `effectiveLayout` for what renders; branch on `reason` where you branched on `autoDetected` ("width", "keyboardType" and "layouts" were auto-detected). In the UI5 control, `layout` / `getLayout()` now hold the intent rather than the layout on screen: read `getEffectiveLayout()` for what renders. A secondary `{layout:*}` pick no longer writes `layout`, and `setLayout()` with the current value is a no-op - call `resetLayout()` to drop a secondary pick. In the web component a primary `{layout:*}` pick now writes and reflects `layout`, and `layout-change` also fires for a change the `layout` attribute asked for.
* **keyboard:** a request while autoCompact holds the keyboard narrow fires one layoutChange naming the layout that renders (e.g. home-c) instead of one for the request and one for the counterpart a frame later. autoDetected is now false only when what renders is exactly what was requested; a request rendered as its compact counterpart reports true. Every layoutChange carries a new requestedLayout parameter naming the layout last asked for; consumers that persisted the layout from autoDetected: false events should persist requestedLayout from any event.

### Features

* **keyboard:** derive the kiosk rendered layout from its inputs ([cd87fdc](https://github.com/wridgeu/ui5-keyboard/commit/cd87fdc7a90fd698edfd25c79a9382c6f5fa84e6))
* **keyboard:** separate the layout intent from the effective layout ([41621c6](https://github.com/wridgeu/ui5-keyboard/commit/41621c69e4c7c092cfe39f4afe6cfae8059cad95))


### Bug Fixes

* **demo:** give controller-built controls stable ids and pin the flp spec to them ([92d3562](https://github.com/wridgeu/ui5-keyboard/commit/92d35626bb4185799b12cd277a3f85a353c857b6))
* **demo:** give controller-built controls stable ids and pin the flp spec to them ([47e414d](https://github.com/wridgeu/ui5-keyboard/commit/47e414d0d996e744dfc52fe44770bca30268d8ae))
* **demo:** keep docked-page bottom padding at phone widths ([ffc7906](https://github.com/wridgeu/ui5-keyboard/commit/ffc790609211fda52e35cd5babdee5765993e394))
* **demo:** keep kiosk control rows inside their cards at phone width ([c7828b4](https://github.com/wridgeu/ui5-keyboard/commit/c7828b487a79143ba3a671f0464f429653beb237))
* **demo:** list every sequence continuation and clear the hint on timeout ([e6a5868](https://github.com/wridgeu/ui5-keyboard/commit/e6a5868dcac00eda38ce84a492cfb029ad8ff451))
* **demo:** make the outer bubbling target reachable ([48c24a6](https://github.com/wridgeu/ui5-keyboard/commit/48c24a6b9346a334a1c41cf0993e2e411796e3ca))
* **demo:** QA findings on docked padding, sequences hint, bubbling target, phone-width cards ([bc330e2](https://github.com/wridgeu/ui5-keyboard/commit/bc330e2bcb7278e2922d7f395153750ef9c48977))
* **demo:** wrap programmatic and custom-layouts cards at phone width ([449f69b](https://github.com/wridgeu/ui5-keyboard/commit/449f69b207d554422d144780aee75e4798870e7e))
* **demo:** wrap programmatic and custom-layouts cards at phone width ([c335cce](https://github.com/wridgeu/ui5-keyboard/commit/c335cce72b432bfcec4e4eb4d961a382a8cdfac9))
* **keyboard:** apply the switch effects to every effective-layout change ([ba3f65f](https://github.com/wridgeu/ui5-keyboard/commit/ba3f65f8ee2b68ec509fe0b94ad8a608bf35ebf8))
* **keyboard:** auto-type a ui5-input focused after a numpad target ([0d4ce92](https://github.com/wridgeu/ui5-keyboard/commit/0d4ce927e714e723be5e3c47f035ac8b6c5b22c5))
* **keyboard:** break the shift double-tap on any key in between ([09cf7da](https://github.com/wridgeu/ui5-keyboard/commit/09cf7da356bf75d358f55a067c0c6fa8d549539e))
* **keyboard:** cancel a held key press when the layout switches ([ccd608e](https://github.com/wridgeu/ui5-keyboard/commit/ccd608e886a72407258f9579b213a1fb03ee0e66))
* **keyboard:** cancel a held key press when the layout switches ([d13b8db](https://github.com/wridgeu/ui5-keyboard/commit/d13b8dbdcb15df38962f809c6fbc7cd3368d7e29))
* **keyboard:** check write-time diagnostics once per input ([7a53bc5](https://github.com/wridgeu/ui5-keyboard/commit/7a53bc51b361230c8de8eaee807c82f99bcf5507))
* **keyboard:** check write-time diagnostics once per input ([899a7c9](https://github.com/wridgeu/ui5-keyboard/commit/899a7c95cb253f42d6ba48a591e61f0f4a4cca6b))
* **keyboard:** claim a focused input inside an open shadow root ([514af1a](https://github.com/wridgeu/ui5-keyboard/commit/514af1a961aee7cf2f2da468bc006e034c6a06c3))
* **keyboard:** close the shift double-tap window on every non-shift key ([d910ae4](https://github.com/wridgeu/ui5-keyboard/commit/d910ae4294a7f7e96065fea0d79fb0a4a795aff8))
* **keyboard:** report no layout change for the constructor settings ([7870b47](https://github.com/wridgeu/ui5-keyboard/commit/7870b47629ba6e3b2b235082c3aeebc5051039a7))
* **keyboard:** return focus to the target input after a pointer variant pick ([7e864ec](https://github.com/wridgeu/ui5-keyboard/commit/7e864eccbed2524fa174cbe4b419f36bcc6ea3f8))
* **keyboard:** return focus to the target input after a pointer variant pick ([8e82b05](https://github.com/wridgeu/ui5-keyboard/commit/8e82b055a6188a46002d07de0bcc9e7ba0452257))
* **kiosk:** keep the physical-key mirror off keys a layout change re-seats ([c0063a4](https://github.com/wridgeu/ui5-keyboard/commit/c0063a40c266b3dcbd0055702904e6cd61d5c15a))
* **kiosk:** keep the physical-key mirror off keys a layout change re-seats ([203942b](https://github.com/wridgeu/ui5-keyboard/commit/203942ba3a3fa35c0410f0ab1c096903695f6a16))
* **styles:** shrink the key floor only as far as a full row needs ([6c6dfb8](https://github.com/wridgeu/ui5-keyboard/commit/6c6dfb88738cafaf3dacbe2e01e6bce42465d8f3))
* **styles:** shrink the key floor only as far as a full row needs ([a4fbf79](https://github.com/wridgeu/ui5-keyboard/commit/a4fbf7959a1a256b9a42d1d30deaf47187645155))
* **test:** clear the qunit report before the port check ([dc5bbca](https://github.com/wridgeu/ui5-keyboard/commit/dc5bbcad84b712fcefe9403aba0415e6714618ec))
* **test:** clear the qunit report before the port check ([2860c6e](https://github.com/wridgeu/ui5-keyboard/commit/2860c6eb53a39c5ddd77b6bd9d640a20a6d27b7d))


### Code Refactoring

* **kiosk:** arm auto-show listeners from one docked-and-autoshow sync ([a3dcebe](https://github.com/wridgeu/ui5-keyboard/commit/a3dcebe59a2ee0d62131c748e54a1abfe72d1022))
* **kiosk:** arm auto-show listeners from one docked-and-autoshow sync ([6b89921](https://github.com/wridgeu/ui5-keyboard/commit/6b8992178e1399e00c21d911640444fed8d8f24c))

## 0.1.0 (2026-09-13)


### ⚠ BREAKING CHANGES

* **keyboard:** replace the four instance properties with a customLayouts slot ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216))
* **keyboard:** replace the four instance maps with a customLayouts aggregation ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216))
* **keyboard:** layer the variant defaults tier under named entries ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216))

### Features

* export the target and i18n resolver types from both keyboards ([fdca7ea](https://github.com/wridgeu/ui5-keyboard/commit/fdca7ea17806f9ee13ef2e8e4849ec1d0c08250f))
* extend the selection when a navigation key carries Shift ([3daaffb](https://github.com/wridgeu/ui5-keyboard/commit/3daaffb8dd0ac8b1e66fcaf1198d5516a47ce64a))
* extend the selection with Shift + navigation keys, add {shift} to the nav and fkeys layouts ([#255](https://github.com/wridgeu/ui5-keyboard/issues/255)) ([2bf0a9b](https://github.com/wridgeu/ui5-keyboard/commit/2bf0a9b6943a46db4da0242136dafd0bbea8ffec))
* forward the shift modifier from the F-key controller to the caret move ([0436307](https://github.com/wridgeu/ui5-keyboard/commit/04363078349c768c92d246ada230cbc16aa59a9c))
* **keyboard:** add reset() to clear transient state on both twins ([#199](https://github.com/wridgeu/ui5-keyboard/issues/199)) ([43670c8](https://github.com/wridgeu/ui5-keyboard/commit/43670c8352b87444dd827379762103d082b1ffc3))
* **keyboard:** add the custom-layout fold and its diagnostics ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([eb9955c](https://github.com/wridgeu/ui5-keyboard/commit/eb9955c45c8fe50c85fcc0d70dc3dcd4277e8275))
* **keyboard:** add the ja-kana-compact layout for narrow keyboards ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([01b235f](https://github.com/wridgeu/ui5-keyboard/commit/01b235f98f1bf35796d55b918967ad097690fbb0))
* **keyboard:** emit ẞ (U+1E9E) directly from the base ß key under CapsLock ([#169](https://github.com/wridgeu/ui5-keyboard/issues/169)) ([1aa7b07](https://github.com/wridgeu/ui5-keyboard/commit/1aa7b074c1df2db0c4d5bb7689c6aab006fee29d))
* **keyboard:** finish the autoCompact tier's public and assistive surface ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([504ae69](https://github.com/wridgeu/ui5-keyboard/commit/504ae6900b5ec1977fa3b329894367978bfa496d))
* **keyboard:** layer the variant defaults tier under named entries ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([3152f37](https://github.com/wridgeu/ui5-keyboard/commit/3152f37075fb188fc2855c564bd6005f9ae10856))
* **keyboard:** long-press accent-variant popup with German umlauts ([#162](https://github.com/wridgeu/ui5-keyboard/issues/162)) ([f33d7ed](https://github.com/wridgeu/ui5-keyboard/commit/f33d7eda0bbd944188bb37d5b4625a298ee32fe6))
* **keyboard:** per-layout metadata and keycap language ([#215](https://github.com/wridgeu/ui5-keyboard/issues/215), [#213](https://github.com/wridgeu/ui5-keyboard/issues/213)) ([44b8eec](https://github.com/wridgeu/ui5-keyboard/commit/44b8eec5b5c7b70c6f66b38a34039f7df6c1458e))
* **keyboard:** publish each key's logical grid coordinate in the DOM ([226955b](https://github.com/wridgeu/ui5-keyboard/commit/226955b14e92913fe6770b18a9ac8f17ae199379))
* **keyboard:** replace the four instance maps with a customLayouts aggregation ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([2469d8f](https://github.com/wridgeu/ui5-keyboard/commit/2469d8f17dd92e03b5da187fca7dc295dd6b76b9))
* **keyboard:** replace the four instance properties with a customLayouts slot ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([539b637](https://github.com/wridgeu/ui5-keyboard/commit/539b637ea6f8496cbb4c4fa28fe449683d75203d))
* **keyboard:** report a `controls` entry that names no control ([#224](https://github.com/wridgeu/ui5-keyboard/issues/224)) ([0b484eb](https://github.com/wridgeu/ui5-keyboard/commit/0b484eb6874df20b4ec9db9d277b5ef21bc3df9f))
* **keyboard:** resolve accent variants through a per-instance table ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([b45a8c8](https://github.com/wridgeu/ui5-keyboard/commit/b45a8c879b1e2fe8f013497dd721347c2b22d6b9))
* **keyboard:** tier a layout against its compact form with autoCompact ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([5dbd74e](https://github.com/wridgeu/ui5-keyboard/commit/5dbd74e8a08edeb4cdebe6624895e3b0a49d139f))
* **keyboard:** variant hint, popup a11y, and a WCAG key target-size floor ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([c0809f5](https://github.com/wridgeu/ui5-keyboard/commit/c0809f575e447d1589f2587eeff4751698b4e7de))
* **kiosk-keyboard-webc:** name the built-in special keys as CSS parts ([#231](https://github.com/wridgeu/ui5-keyboard/issues/231)) ([52aa136](https://github.com/wridgeu/ui5-keyboard/commit/52aa136498eef7ca741452241b749caacab6383c))
* **kiosk:** give the live region an announcement queue ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([6a2d168](https://github.com/wridgeu/ui5-keyboard/commit/6a2d1687c5a5df8660125515b10b3ff3e01c10d5))
* **kiosk:** type the per-instance override properties for consumption ([d4372a5](https://github.com/wridgeu/ui5-keyboard/commit/d4372a5ae6b5d9c5f91c65fe3eaa5fb04ade0996))
* **layouts:** put {shift} on the nav and fkeys layouts ([0dcb965](https://github.com/wridgeu/ui5-keyboard/commit/0dcb96526f47257c9d1eeba50a98e2d48949147c))
* **tools:** flag comments that restate the statement below them ([35c9c84](https://github.com/wridgeu/ui5-keyboard/commit/35c9c842c79f1f5289ee33e2c63c91c6b81b1b9a))
* type the shifted glyph on Shift+Enter, and show the press on the keyboard path ([a4578f3](https://github.com/wridgeu/ui5-keyboard/commit/a4578f33d929bb95f04334dc18b626c9e385b82f))
* **webc:** link the keyboard to its target with aria-controls ([#253](https://github.com/wridgeu/ui5-keyboard/issues/253)) ([62a30e1](https://github.com/wridgeu/ui5-keyboard/commit/62a30e158b9170fb4924c39be901a4e6791deff8))
* **webc:** link the keyboard to its target with aria-controls ([#253](https://github.com/wridgeu/ui5-keyboard/issues/253)) ([b79ba88](https://github.com/wridgeu/ui5-keyboard/commit/b79ba8886289faa924616f651aaef9b85416e59f))


### Bug Fixes

* **a11y:** announce leaving Caps Lock in both twins ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([b390eb3](https://github.com/wridgeu/ui5-keyboard/commit/b390eb300a2b18d1bc9c62a93417a13a0e9f5009))
* **a11y:** keep the Caps Lock ring visible under hover and focus ([db7f9ed](https://github.com/wridgeu/ui5-keyboard/commit/db7f9ed7582f442561c16b640389891d32e78ea8))
* activate a focused keycap once per press, not once per OS repeat ([2b35fdd](https://github.com/wridgeu/ui5-keyboard/commit/2b35fddd16b171df5691463c25d1424b8b1dd8d2)), closes [#242](https://github.com/wridgeu/ui5-keyboard/issues/242)
* announce through the framework's live region, not a control-owned node ([01a69f3](https://github.com/wridgeu/ui5-keyboard/commit/01a69f34e687accd663a3d479e98ad51fe9a7a12))
* apply the post-merge review findings from [#314](https://github.com/wridgeu/ui5-keyboard/issues/314) ([41a07aa](https://github.com/wridgeu/ui5-keyboard/commit/41a07aaa2d576b0c4f4e2a1702d95f111a1b61e4))
* **auto-show:** a programmatic show() cancels the deferred auto-show close in both twins ([e59d593](https://github.com/wridgeu/ui5-keyboard/commit/e59d59302fc1bba52ef3560b2814ddd09b2c69f7)), closes [#302](https://github.com/wridgeu/ui5-keyboard/issues/302)
* bug backlog [#272](https://github.com/wridgeu/ui5-keyboard/issues/272)-[#276](https://github.com/wridgeu/ui5-keyboard/issues/276) ([8c309d1](https://github.com/wridgeu/ui5-keyboard/commit/8c309d1b4bf19df7bcdf8eefb25e367e5a9ba9dc))
* **ci:** pin the invariants runs to --ignore-snapshots ([0048d7b](https://github.com/wridgeu/ui5-keyboard/commit/0048d7bfa6cac17fb3781d03f6c3b3e41f5d0c4a))
* close the accent popup when the keyboard is disabled ([#251](https://github.com/wridgeu/ui5-keyboard/issues/251), [#256](https://github.com/wridgeu/ui5-keyboard/issues/256)) ([3459178](https://github.com/wridgeu/ui5-keyboard/commit/345917879a0b6217d47c9c5be3babae6a6cefd58))
* close the open bug backlog ([#249](https://github.com/wridgeu/ui5-keyboard/issues/249), [#250](https://github.com/wridgeu/ui5-keyboard/issues/250), [#257](https://github.com/wridgeu/ui5-keyboard/issues/257), [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)) ([bb02184](https://github.com/wridgeu/ui5-keyboard/commit/bb02184771b418f074a75d185ef8c0c77413d2a4))
* converge how and when both twins read the Shift state ([#248](https://github.com/wridgeu/ui5-keyboard/issues/248), [#252](https://github.com/wridgeu/ui5-keyboard/issues/252), [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)) ([b57be97](https://github.com/wridgeu/ui5-keyboard/commit/b57be976769ace123f237dfe854cfe0add216a12))
* converge the one-shot Shift contract across both twins ([f31f4c0](https://github.com/wridgeu/ui5-keyboard/commit/f31f4c0df22a528d26dfd314f07c92ea35283d2d))
* **css:** paint the latched Shift on any {shift} key, in both twins ([3526586](https://github.com/wridgeu/ui5-keyboard/commit/3526586028a8db107a08a943f52b07bd75802fe7)), closes [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)
* **demo:** let the shared-target ref-count card claim its input ([#294](https://github.com/wridgeu/ui5-keyboard/issues/294)) ([4c80669](https://github.com/wridgeu/ui5-keyboard/commit/4c806697cbe7a60e68fa55d1eb8eb22d749ca19b))
* **demo:** let the shared-target ref-count card claim its input ([#294](https://github.com/wridgeu/ui5-keyboard/issues/294)) ([6b2c427](https://github.com/wridgeu/ui5-keyboard/commit/6b2c427e7498bab6dfe3ef68058a415192798c98))
* detect a target claimed before the first focus ([4888700](https://github.com/wridgeu/ui5-keyboard/commit/48887008e739d0c87ad86180322f2389662787ce)), closes [#250](https://github.com/wridgeu/ui5-keyboard/issues/250)
* detect the keyboard type before suppression masks the signal ([3698090](https://github.com/wridgeu/ui5-keyboard/commit/369809023c5eb5cb22ac2a863c5aff2deb17a365)), closes [#250](https://github.com/wridgeu/ui5-keyboard/issues/250)
* end a keyboard press only on the key that began it ([3f4b855](https://github.com/wridgeu/ui5-keyboard/commit/3f4b855a345335cdb5b1752c8e3b329700fb03e3))
* finish the [#265](https://github.com/wridgeu/ui5-keyboard/issues/265) sweep - real coverage for three unguarded paths ([854a2e1](https://github.com/wridgeu/ui5-keyboard/commit/854a2e16d44847c44f5b35a28b111e92b6fbd45a))
* finish the [#265](https://github.com/wridgeu/ui5-keyboard/issues/265) sweep - real coverage for three unguarded paths ([a1faee0](https://github.com/wridgeu/ui5-keyboard/commit/a1faee02134869e7ca0f3f6421069b1ea7265df2))
* gate the live-region singleton on Core.ready, not a render hook ([f197df9](https://github.com/wridgeu/ui5-keyboard/commit/f197df9d0ff8572397544c0810ea4540f4163236))
* guard the Hangul composition path and clamp its commit ([e697441](https://github.com/wridgeu/ui5-keyboard/commit/e697441f0cfd4a4d0f047cb7a97286cebf8505dc)), closes [#249](https://github.com/wridgeu/ui5-keyboard/issues/249)
* honour maxlength and replace the selection when a composition opens ([e61974d](https://github.com/wridgeu/ui5-keyboard/commit/e61974d7b4c0e686d964dda06ac86a053dcd0fe4)), closes [#273](https://github.com/wridgeu/ui5-keyboard/issues/273)
* insert and delete through the platform so maxlength and undo survive ([#230](https://github.com/wridgeu/ui5-keyboard/issues/230)) ([#234](https://github.com/wridgeu/ui5-keyboard/issues/234)) ([9ec0770](https://github.com/wridgeu/ui5-keyboard/commit/9ec07701c5b1c393d049202d98dd5fa2c778e9c0))
* keep a disabled keyboard inert once a gesture is already running ([#251](https://github.com/wridgeu/ui5-keyboard/issues/251), [#256](https://github.com/wridgeu/ui5-keyboard/issues/256)) ([4e40ebd](https://github.com/wridgeu/ui5-keyboard/commit/4e40ebd50400e5e2487f5eb95d55abfb4f97e152))
* keep a disabled keyboard inert once a gesture is already running ([#251](https://github.com/wridgeu/ui5-keyboard/issues/251), [#256](https://github.com/wridgeu/ui5-keyboard/issues/256)) ([144f3fe](https://github.com/wridgeu/ui5-keyboard/commit/144f3febb00562ead8f8ac83053206f4dd64eba7))
* **keyboard:** cap the narrow-width gap, floor 24 real px, keep the hint legible ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([ef18d44](https://github.com/wridgeu/ui5-keyboard/commit/ef18d44d14878ea51ff99f5f512805e6a8810ccf))
* **keyboard:** clear the keycap language on a layout switch, report a rejected entry once ([7b9be78](https://github.com/wridgeu/ui5-keyboard/commit/7b9be78ef2a19d4507072e9ae5c545977c65d662)), closes [#218](https://github.com/wridgeu/ui5-keyboard/issues/218)
* **keyboard:** defer the root aria-label to ariaLabelledBy when it names the group ([92e8982](https://github.com/wridgeu/ui5-keyboard/commit/92e8982ff684a2b2812ba5272b25a63c691428fa))
* **keyboard:** dismiss the variant popup on the release paths the press skipped ([#175](https://github.com/wridgeu/ui5-keyboard/issues/175)) ([8a1c2c8](https://github.com/wridgeu/ui5-keyboard/commit/8a1c2c8d98928c6cf76c0bb0cd87d8d1600c58ac))
* **keyboard:** drop an empty controls token and give LayoutFacet a default ([#223](https://github.com/wridgeu/ui5-keyboard/issues/223), [#224](https://github.com/wridgeu/ui5-keyboard/issues/224)) ([504211e](https://github.com/wridgeu/ui5-keyboard/commit/504211e0fd5a8c0bf5a77a9b96bb3943dce8e96f))
* **keyboard:** drop aria-expanded from variant keys; cover forced-colors hint ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([58aeecf](https://github.com/wridgeu/ui5-keyboard/commit/58aeecf785cd992dd36d3d92f9170d463bdc49c3))
* **keyboard:** escape the non-ASCII in the new i18n bundle values ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([956f50e](https://github.com/wridgeu/ui5-keyboard/commit/956f50e892fd9ce196dec45ca426fa1bdb3c1648))
* **keyboard:** give Page Up/Down glyphs that read apart from the arrows ([a34eff3](https://github.com/wridgeu/ui5-keyboard/commit/a34eff38ab10f7a5292448047a5a05a811c848be)), closes [#221](https://github.com/wridgeu/ui5-keyboard/issues/221)
* **keyboard:** hold the accent-variant popup steady when the long-press releases ([ac8237f](https://github.com/wridgeu/ui5-keyboard/commit/ac8237f9835bcd16a74d7482da4110ada160303d))
* **keyboard:** honor a descriptor's `secondary: false` over the built-in flag ([2fb60f1](https://github.com/wridgeu/ui5-keyboard/commit/2fb60f1d066413994d9808ce5f21874f7f247a98))
* **keyboard:** identify the close a stale afterClose belongs to ([#175](https://github.com/wridgeu/ui5-keyboard/issues/175)) ([78d6aca](https://github.com/wridgeu/ui5-keyboard/commit/78d6aca0bbb91892c41f965a89bee5ce7808ed77))
* **keyboard:** keep a composition alive across an unrelated middleware swap ([5a5f2c2](https://github.com/wridgeu/ui5-keyboard/commit/5a5f2c2f178eed6c7b1a3c3b2cc3471a2a9ac1a8))
* **keyboard:** keep a right-click and a held commit off the key action ([d937038](https://github.com/wridgeu/ui5-keyboard/commit/d93703876caa2dc5687c56bd47535219a5fbb00a))
* **keyboard:** keep accent options in one row up to 92vw ([dd6bb49](https://github.com/wridgeu/ui5-keyboard/commit/dd6bb491120a2e28bd53ebde1125c95a4ee1218d))
* **keyboard:** keep Arabic keycaps in the isolated letter form ([0a4899a](https://github.com/wridgeu/ui5-keyboard/commit/0a4899aced91b731a50be7f74989eee662eccbf4))
* **keyboard:** keep docked keyboard open when the accent-variant popup opens ([ef384e9](https://github.com/wridgeu/ui5-keyboard/commit/ef384e9e184cce2019778f5e4cee0984a49ffc86))
* **keyboard:** keep the variant popup's gestures and lookups honest ([b184010](https://github.com/wridgeu/ui5-keyboard/commit/b184010b54c2b180da28f10f7d51f7e076fbfe9d))
* **keyboard:** keep variant aria-expanded correct across re-render ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([ec91309](https://github.com/wridgeu/ui5-keyboard/commit/ec91309459a6926d04230d7a6ac960474e6435b6))
* **keyboard:** keep word labels legible at narrow key widths ([#206](https://github.com/wridgeu/ui5-keyboard/issues/206), [#205](https://github.com/wridgeu/ui5-keyboard/issues/205)) ([dd117a5](https://github.com/wridgeu/ui5-keyboard/commit/dd117a5c7df72f64c565ee2686f96f26e53810d2))
* **keyboard:** key the keycap language on label provenance, not key type ([d0d13c9](https://github.com/wridgeu/ui5-keyboard/commit/d0d13c9bcd68126e4081c6b4f15b716606805e92))
* **keyboard:** make CapsLock uppercase-mode instead of a Shift alias ([#176](https://github.com/wridgeu/ui5-keyboard/issues/176)) ([0dad484](https://github.com/wridgeu/ui5-keyboard/commit/0dad4843880eaa3167a6b64dd01937a09193015b))
* **keyboard:** merge accent-variant tables and close the validation holes ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([9301caf](https://github.com/wridgeu/ui5-keyboard/commit/9301cafa77f1729ba4b2c9605135a5d087a26bb3))
* **keyboard:** mirror arrow navigation in RTL and fix two CSS cascade bugs ([2fc8e2a](https://github.com/wridgeu/ui5-keyboard/commit/2fc8e2af27c41d1835b5f3b389388deb9ce3d418))
* **keyboard:** mirror the variant popup in RTL and group its options as a toolbar ([f9c9a35](https://github.com/wridgeu/ui5-keyboard/commit/f9c9a35e82eced3a62fbb8ae4feb781d902c943e))
* **keyboard:** paint accent-option cells at the full key height, evenly inset ([81d4f73](https://github.com/wridgeu/ui5-keyboard/commit/81d4f73e257ddd3eeacdc5be37123d3623900a98))
* **keyboard:** paint the variant hint at every width; floor yields to reachability ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([84d0adf](https://github.com/wridgeu/ui5-keyboard/commit/84d0adf61671da0c687e95cebb719cdc0320c4de))
* **keyboard:** re-anchor the variant popup from the hold path too ([#175](https://github.com/wridgeu/ui5-keyboard/issues/175)) ([750529b](https://github.com/wridgeu/ui5-keyboard/commit/750529b3072b9dd95962c0b646412980c2c520c5))
* **keyboard:** read `controls` and `suppress` as token lists ([#223](https://github.com/wridgeu/ui5-keyboard/issues/223), [#224](https://github.com/wridgeu/ui5-keyboard/issues/224)) ([5397d0d](https://github.com/wridgeu/ui5-keyboard/commit/5397d0ddd7ec68b9091ad7a4224b47a304e7889c))
* **keyboard:** repair the RTL hint mirror, icon box scope and forced-colors arm ([6291b01](https://github.com/wridgeu/ui5-keyboard/commit/6291b01bf2aa5b8b6b81440e3af7233990d1cbc6))
* **keyboard:** resolve one effective layout name for surface, table and middleware ([f941be8](https://github.com/wridgeu/ui5-keyboard/commit/f941be8f97f7694ab2e9636aa07393e61f6890a2))
* **keyboard:** retire the F-key CSS wrap for a compact layout ([e2c9d2c](https://github.com/wridgeu/ui5-keyboard/commit/e2c9d2c6d6da072030bef5669dfd768d67383425))
* **keyboard:** route accent-variant commit through the composition path ([4f06d01](https://github.com/wridgeu/ui5-keyboard/commit/4f06d01f21beafbec78b1ee2b9fca094a398792d))
* **keyboard:** scale the docked max-width with the root font size ([4d7bc60](https://github.com/wridgeu/ui5-keyboard/commit/4d7bc600f209be29826de4189b5f8a82a303f205))
* **keyboard:** ship the compact nav row as layout data, not a CSS reflow ([2a5c408](https://github.com/wridgeu/ui5-keyboard/commit/2a5c408663491d877986f53e37539c5c592bc785)), closes [#212](https://github.com/wridgeu/ui5-keyboard/issues/212)
* **keyboard:** size accent-popup options to the key footprint, restore the arrow ([9e815c2](https://github.com/wridgeu/ui5-keyboard/commit/9e815c2aadfc00df0296dcebb9eb2bcc5fe2e326))
* **keyboard:** size the variant popover before it measures, and re-anchor on a second key ([#175](https://github.com/wridgeu/ui5-keyboard/issues/175)) ([1ad56c0](https://github.com/wridgeu/ui5-keyboard/commit/1ad56c0224ec5e567c3983bd36e20084bbde7b2b))
* **keyboard:** three defects the demos and a second review pass exposed ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([bd929f3](https://github.com/wridgeu/ui5-keyboard/commit/bd929f35ec870dd8066b50ce0612209d0a8d06ae))
* **keyboard:** tidy accent-variant PR (i18n parity, ß base, dead code, prose) ([af37f25](https://github.com/wridgeu/ui5-keyboard/commit/af37f25ce20c1ab56bdd5b968c7b8d8ae0c1ead5))
* **kiosk-keyboard:** write the value through the input the edit resolved to ([b8764aa](https://github.com/wridgeu/ui5-keyboard/commit/b8764aa15f99f149e5234667007140f5ad5521b6))
* **kiosk-webc:** include the root border in the natural height ([#190](https://github.com/wridgeu/ui5-keyboard/issues/190)) ([6c4e1a0](https://github.com/wridgeu/ui5-keyboard/commit/6c4e1a0125521fb33114790f6f680ddf4ca396aa))
* **kiosk:** cap fkey icon at 1.6em to align nav scaling with webc ([#161](https://github.com/wridgeu/ui5-keyboard/issues/161)) ([d6c252e](https://github.com/wridgeu/ui5-keyboard/commit/d6c252e8daf3caceaef1cdc7610e522284026c4b))
* **kiosk:** carry liveChange under newValue as well ([7f0c834](https://github.com/wridgeu/ui5-keyboard/commit/7f0c834f75599cf5c4f08674823a0ef25127a51e)), closes [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)
* **kiosk:** carry the committed text on compositionend ([0d78481](https://github.com/wridgeu/ui5-keyboard/commit/0d7848123928ab0c0d584da9a1bec4d304e4de7c))
* **kiosk:** classify empty {layout:}/{fkey:} tokens as unknown ([468710d](https://github.com/wridgeu/ui5-keyboard/commit/468710d2e1f2dfe640492a7ac00f507a5a70a489))
* **kiosk:** crop visual baselines from a full-page capture ([#204](https://github.com/wridgeu/ui5-keyboard/issues/204)) ([4aa156e](https://github.com/wridgeu/ui5-keyboard/commit/4aa156e3f58ec4b66873f9aff0750c8cc4e7c9ab))
* **kiosk:** dead 'ABC' key on numeric keyboards; CI node_modules cache; release-please initial-version ([5769318](https://github.com/wridgeu/ui5-keyboard/commit/576931822ac85ce7b447e375c877985b41c4f477))
* **kiosk:** declare CustomLayout and the new types in the library manifest ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([08256d7](https://github.com/wridgeu/ui5-keyboard/commit/08256d70d18bba2a9d40c81c0a7637607301b6b1))
* **kiosk:** drop every in-flight key press in reset() ([ee7cb30](https://github.com/wridgeu/ui5-keyboard/commit/ee7cb30acef09a965fc987bea9bf756248db60f2))
* **kiosk:** drop every in-flight key press in reset() ([1c27ea4](https://github.com/wridgeu/ui5-keyboard/commit/1c27ea4deb3f261db7b13c8051f36fe2450d2792))
* **kiosk:** drop in-flight presses and the accent popup in close() too ([4a92f2c](https://github.com/wridgeu/ui5-keyboard/commit/4a92f2ca9139295899e7be99890b4f598e09b62c))
* **kiosk:** hide the internal active-target association ([26db1bc](https://github.com/wridgeu/ui5-keyboard/commit/26db1bc87d24a82522192e48b6685cda11ea7298))
* **kiosk:** keep a held keycap painted across a re-render ([cede3d8](https://github.com/wridgeu/ui5-keyboard/commit/cede3d8cb1cfe29838ba6d94238466452537b7b9)), closes [#257](https://github.com/wridgeu/ui5-keyboard/issues/257)
* **kiosk:** keep the physical-key highlight across a re-render ([7507f5f](https://github.com/wridgeu/ui5-keyboard/commit/7507f5f122716004f3a0772a390edddd71f39ddf))
* **kiosk:** log the invalid-icon warning under the library component ([93c4383](https://github.com/wridgeu/ui5-keyboard/commit/93c4383f51dfc032eaa5d59202fdd78b3cc34561))
* **kiosk:** pace the shared live region page-wide, not per instance ([4fe5c42](https://github.com/wridgeu/ui5-keyboard/commit/4fe5c4243b8c2fbbd179f5c8ad15644b4abfb389))
* **kiosk:** pace the shared live region page-wide, not per instance ([9a00005](https://github.com/wridgeu/ui5-keyboard/commit/9a00005a4d1e6ec0cde60a2bbcd870e5fe34f4ee)), closes [#266](https://github.com/wridgeu/ui5-keyboard/issues/266)
* **kiosk:** restore the icon-only bump for nav/function keys ([#205](https://github.com/wridgeu/ui5-keyboard/issues/205)) ([211f551](https://github.com/wridgeu/ui5-keyboard/commit/211f5511a7a0c184d4bce777ed160ac7e008a806))
* **kiosk:** restore the selection direction along with the caret after an on-screen edit ([4693289](https://github.com/wridgeu/ui5-keyboard/commit/4693289487a1cf59ba83724f6e5a5cc0ced38724))
* **kiosk:** restore the target caret after an on-screen edit with focus parked on a keycap ([1d731a3](https://github.com/wridgeu/ui5-keyboard/commit/1d731a3d97a0f60518395e1250a2e49bef7a728f)), closes [#297](https://github.com/wridgeu/ui5-keyboard/issues/297)
* **kiosk:** revert data-key-type to classes to fix light-DOM cascade ([#173](https://github.com/wridgeu/ui5-keyboard/issues/173)) ([0241764](https://github.com/wridgeu/ui5-keyboard/commit/0241764c6894d0aa767d408449a9727dd9ff547a))
* **kiosk:** ship the ARIA_SHIFT_OFF key and stop banking detached announcements ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([4333214](https://github.com/wridgeu/ui5-keyboard/commit/4333214aeecfaece0b59c75694250fdf29f8b940))
* **kiosk:** tier on the granted border box; document numpad guard asymmetry ([#193](https://github.com/wridgeu/ui5-keyboard/issues/193), [#194](https://github.com/wridgeu/ui5-keyboard/issues/194)) ([90303d5](https://github.com/wridgeu/ui5-keyboard/commit/90303d55c9981133be8a8c5d0404abba3624790b))
* let the depress outrank the focus lift on a keyboard-activated key ([bf74ae4](https://github.com/wridgeu/ui5-keyboard/commit/bf74ae4918def0ac1072b37322b51b68e3a2fb82))
* library bugs from the QA sweeps ([#296](https://github.com/wridgeu/ui5-keyboard/issues/296), [#302](https://github.com/wridgeu/ui5-keyboard/issues/302), [#306](https://github.com/wridgeu/ui5-keyboard/issues/306), [#297](https://github.com/wridgeu/ui5-keyboard/issues/297)) ([e61e109](https://github.com/wridgeu/ui5-keyboard/commit/e61e1097a247b182ff414b87f69fc76d8f2c1b5f))
* prime the live region from onBeforeRendering, not a gated init ([5c507c8](https://github.com/wridgeu/ui5-keyboard/commit/5c507c885a37e402a0bdcc7be750a78856904d5f))
* put the kiosk live region back in the a11y tree, drop the plural slot ([#247](https://github.com/wridgeu/ui5-keyboard/issues/247), [#254](https://github.com/wridgeu/ui5-keyboard/issues/254)) ([df1a47c](https://github.com/wridgeu/ui5-keyboard/commit/df1a47c348b96d25ae1da08077000881199e31f0))
* put the kiosk live region back in the a11y tree, drop the plural slot ([#247](https://github.com/wridgeu/ui5-keyboard/issues/247), [#254](https://github.com/wridgeu/ui5-keyboard/issues/254)) ([5d5e887](https://github.com/wridgeu/ui5-keyboard/commit/5d5e887547954db048f08f1304e6face3db8e2e5))
* **repo:** make the Arabic probe platform-honest and close the audit findings ([227b1d3](https://github.com/wridgeu/ui5-keyboard/commit/227b1d374babd8edb5ec602c7b294c8f7b5dacd5)), closes [#221](https://github.com/wridgeu/ui5-keyboard/issues/221)
* report the activating Shift on {backspace} too, not the latch ([b794544](https://github.com/wridgeu/ui5-keyboard/commit/b794544471b38393532b23aa03f5f315592b9cee))
* resolve keys by grid coordinate instead of parsing element ids ([3986a51](https://github.com/wridgeu/ui5-keyboard/commit/3986a5156d0a5cc6758423eca0d0a6b0017a433d))
* resolve keys by grid coordinate instead of parsing element ids ([ff4a04f](https://github.com/wridgeu/ui5-keyboard/commit/ff4a04feeb878a159374bbdbb23dc37be029ea51)), closes [#232](https://github.com/wridgeu/ui5-keyboard/issues/232)
* **responsive:** measure the height constraint in untransformed layout pixels ([#190](https://github.com/wridgeu/ui5-keyboard/issues/190)) ([bd09fb0](https://github.com/wridgeu/ui5-keyboard/commit/bd09fb0a9cf1ed98bacf5dbc8a7587fd2e7ed689))
* return a cleared user layout pick to the base layout in both twins ([#295](https://github.com/wridgeu/ui5-keyboard/issues/295)) ([62a9b80](https://github.com/wridgeu/ui5-keyboard/commit/62a9b8099cd4adbbf9f3697714f05a6d10a46a97))
* return a cleared user layout pick to the base layout in both twins ([#295](https://github.com/wridgeu/ui5-keyboard/issues/295)) ([4d840ba](https://github.com/wridgeu/ui5-keyboard/commit/4d840ba1b96c8659123c8ad5c53d75899d344d89))
* sample Shift at the moment the key acts, and pin the one-shot latch ([#241](https://github.com/wridgeu/ui5-keyboard/issues/241), [#248](https://github.com/wridgeu/ui5-keyboard/issues/248), [#252](https://github.com/wridgeu/ui5-keyboard/issues/252), [#260](https://github.com/wridgeu/ui5-keyboard/issues/260)) ([fddcdcf](https://github.com/wridgeu/ui5-keyboard/commit/fddcdcfabd1404d3fbc265ab429d13dd4ec97e55))
* **styles:** gate webc hover on a hovering pointer, pad the docked edge by the safe-area inset ([#286](https://github.com/wridgeu/ui5-keyboard/issues/286), [#287](https://github.com/wridgeu/ui5-keyboard/issues/287)) ([5bad151](https://github.com/wridgeu/ui5-keyboard/commit/5bad1519b92d1a8a401ac907b75deee2abde557d))
* **styles:** keep the Caps Lock latch signal clear of motion and focus ([c61a60e](https://github.com/wridgeu/ui5-keyboard/commit/c61a60eecece2bce657c99466048f933f6d552a4))
* **styles:** let a press outrank hover on a hovered keycap ([#276](https://github.com/wridgeu/ui5-keyboard/issues/276)) ([e9c0a2b](https://github.com/wridgeu/ui5-keyboard/commit/e9c0a2b85ebfd80b6b1327124b94ee083e537b64))
* **styles:** pad the docked keyboard by the safe-area inset ([#287](https://github.com/wridgeu/ui5-keyboard/issues/287)) ([a722b90](https://github.com/wridgeu/ui5-keyboard/commit/a722b902a8b3e44720d2695c8b00a0772902154a))
* take the live-region singleton at first render, not in init ([359cd54](https://github.com/wridgeu/ui5-keyboard/commit/359cd54e57b02bc398d111fd531be533abef4e3c))
* **webc:** announce through the framework's light-DOM live region ([4e11d6f](https://github.com/wridgeu/ui5-keyboard/commit/4e11d6f9bb743ed47ee712f0c7cef2ecb4341a95))
* **webc:** announce through the framework's light-DOM live region ([602ea37](https://github.com/wridgeu/ui5-keyboard/commit/602ea3766000b32363557e01ecdb3f593a18d5fe))


### Code Refactoring

* **contract:** glyph script as data-glyph-script attribute ([#173](https://github.com/wridgeu/ui5-keyboard/issues/173)) ([183526a](https://github.com/wridgeu/ui5-keyboard/commit/183526a5982e116e47987283d668b3915695e8d2))
* **contract:** key category and fkey flag as data attributes ([#173](https://github.com/wridgeu/ui5-keyboard/issues/173)) ([8c72215](https://github.com/wridgeu/ui5-keyboard/commit/8c72215d5c5a509574b655dab04b2612f95bf4a4))
* **contract:** key width as verbatim data-key-span attribute ([#173](https://github.com/wridgeu/ui5-keyboard/issues/173)) ([b87c117](https://github.com/wridgeu/ui5-keyboard/commit/b87c117f28a351c3af8542c93b0248a99ca8c7b4))
* **contract:** revert webc key category to classes for twin symmetry ([#173](https://github.com/wridgeu/ui5-keyboard/issues/173)) ([7b2c423](https://github.com/wridgeu/ui5-keyboard/commit/7b2c423004727212faf9b89ee583b4fbe056b149))
* decide the one-shot Shift spend once, in the shared key parser ([8d09be3](https://github.com/wridgeu/ui5-keyboard/commit/8d09be3344ddbad4bbe0212cabedc4be114e0b7d))
* deslop the bug-backlog diff ([6d4a2c0](https://github.com/wridgeu/ui5-keyboard/commit/6d4a2c097f3aac399e6d4aec09efa518869fb1b1))
* deslop the live-region diff ([10acbae](https://github.com/wridgeu/ui5-keyboard/commit/10acbae339b4096c78cde8a98168f8c50444e4f5))
* deslop the sweep diff ([e201be6](https://github.com/wridgeu/ui5-keyboard/commit/e201be655afa870d91ec75db39423d6ec2ecb762))
* drop dead code, vacuous guards, and stale lint suppressions ([c957a8c](https://github.com/wridgeu/ui5-keyboard/commit/c957a8ca7c4ed5790979c4253a26802c0625ed7a))
* extract the custom-layout fold cache from both god classes ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([62a289d](https://github.com/wridgeu/ui5-keyboard/commit/62a289dafb4cdfa8477327bf7fbd43b806cc8879))
* extract the layout state machine from both god classes ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([e879ddc](https://github.com/wridgeu/ui5-keyboard/commit/e879ddc8b7ea395933579dbd237a60b422aae3d3))
* flatten the nested ternaries in handleNavigation ([85a919f](https://github.com/wridgeu/ui5-keyboard/commit/85a919f9e8026ea08f49a8c3c65f47947b6cf92c))
* **hangul:** fold the four preedit-opening seams into one helper ([023f2d6](https://github.com/wridgeu/ui5-keyboard/commit/023f2d6d60caff6ae61df30210fbf2760b8193ae))
* hold the grid coordinate as a read-only value ([b52609e](https://github.com/wridgeu/ui5-keyboard/commit/b52609e6c24465f60bfefa65a910b60327ea4cef))
* **keyboard:** align data-has-variants marker on the idiomatic presence convention ([c407802](https://github.com/wridgeu/ui5-keyboard/commit/c407802344f946b14d6eb518fe05e1471f15da12))
* **keyboard:** bind the fold once per resolution path ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([d805294](https://github.com/wridgeu/ui5-keyboard/commit/d8052945be1d22791228ca39598cf9c232a4ccea))
* **keyboard:** dedupe variant-open label build and inline single-caller notifyClosed ([937d9ac](https://github.com/wridgeu/ui5-keyboard/commit/937d9ac896768f11fe782934497525afc35ac623))
* **keyboard:** deslop the autoCompact and ja-kana-compact work ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([7c30238](https://github.com/wridgeu/ui5-keyboard/commit/7c30238834c6fcd768366921e253447627630fc7))
* **keyboard:** deslop the customLayouts branch ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([36688e8](https://github.com/wridgeu/ui5-keyboard/commit/36688e82e3622fe1b83735b5610e8314669f1b89))
* **keyboard:** hoist the warning capture, drop the unregistered-layout log ([2b63223](https://github.com/wridgeu/ui5-keyboard/commit/2b63223493a461bf82b51d97018def05eec82c62))
* **keyboard:** open the variant popup with an honest single-shot hold timer ([e8281c6](https://github.com/wridgeu/ui5-keyboard/commit/e8281c6b14d2868df42d96bf33cf52f9181baac7))
* **keyboard:** read the built-in layout names once, not per diagnostic ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([980d413](https://github.com/wridgeu/ui5-keyboard/commit/980d413a2e85f69fdaa5490609941210468a2b88))
* **keyboard:** read the locale owner off the map the fold already writes ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([07ee056](https://github.com/wridgeu/ui5-keyboard/commit/07ee05648b3a1e225e67575294f57fbc42331129))
* **keyboard:** state the variant contract once instead of four times ([19767d8](https://github.com/wridgeu/ui5-keyboard/commit/19767d8376cba0b113fbca94fc0854c97c103cee))
* **keyboard:** tighten _isNodeInVariantPopover, trim its test scaffolding ([aa02d12](https://github.com/wridgeu/ui5-keyboard/commit/aa02d12f65175b97e65f78394f0a6e7585732872))
* **keyboard:** tighten accent-variant option sizing ([#164](https://github.com/wridgeu/ui5-keyboard/issues/164)) ([6fe625f](https://github.com/wridgeu/ui5-keyboard/commit/6fe625f25f74241304d0b4d0d1decc7b6aaee831))
* **keyboard:** trim dead Spacebar case and the _cancel wrapper from the variant popup ([28db26c](https://github.com/wridgeu/ui5-keyboard/commit/28db26c93eba97a1943ad0e38a9334141ebfd2d7))
* **keyboard:** unify Shift/Caps key resolution behind shiftedGlyph ([#169](https://github.com/wridgeu/ui5-keyboard/issues/169)) ([b90272f](https://github.com/wridgeu/ui5-keyboard/commit/b90272f219903be5d6d4a3e97f596d85e0d68e90))
* **kiosk:** collapse two duplicated bodies in the control ([0419842](https://github.com/wridgeu/ui5-keyboard/commit/041984265a85d93154f0f11af5878474a17ef33f))
* **kiosk:** detach listeners through AbortSignal, drop unused exports ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([0241141](https://github.com/wridgeu/ui5-keyboard/commit/024114122bc91bd7a3805fb71fabe84923e4de00))
* **kiosk:** drop _endComposition, call _dropComposition("commit") ([f74de4c](https://github.com/wridgeu/ui5-keyboard/commit/f74de4c0a8eb1fb031567006f037cc9f0504c811))
* **kiosk:** drop redundant `as const` on the nav enter key type ([3cabcdf](https://github.com/wridgeu/ui5-keyboard/commit/3cabcdfb1f41aeb2cff27e018edcf8498280c684))
* **kiosk:** hoist NAV_KEY_NAMES into the drift-checked core ([a9e340e](https://github.com/wridgeu/ui5-keyboard/commit/a9e340ee04c9c2cc4d74910822c9485d368dd27a))
* **kiosk:** move base-switch reconciliation into the drift-checked core ([95b2b6d](https://github.com/wridgeu/ui5-keyboard/commit/95b2b6d58f7d8e7d53f2373060ce367245032f02))
* **middleware:** byte-check hangul-compose by hoisting its commit step ([f795f7a](https://github.com/wridgeu/ui5-keyboard/commit/f795f7abb62d26ddd38a77602ad31ae4e78a6e2a))
* **middleware:** drop a dead conjunct and align the hangul twins ([b62c4fc](https://github.com/wridgeu/ui5-keyboard/commit/b62c4fc32388c360dad823e714a1b4160993c5a0))
* read the composition flag directly instead of through a getter ([7580996](https://github.com/wridgeu/ui5-keyboard/commit/75809968c57ae98a0863069028be2cd717412951))
* **responsive:** deslop the twin alignment and finish webc parity ([#180](https://github.com/wridgeu/ui5-keyboard/issues/180)) ([7b00af0](https://github.com/wridgeu/ui5-keyboard/commit/7b00af0fae4e2dfcbb8d927e98e28fe77bd1d1fd))
* **responsive:** single-entry indexing and a shared rem-factor test helper ([#180](https://github.com/wridgeu/ui5-keyboard/issues/180)) ([9056e78](https://github.com/wridgeu/ui5-keyboard/commit/9056e7843e6614331be8e3773a6ae67e7dda0ac6))
* split the thirteen functions the complexity rule flags ([c6e407b](https://github.com/wridgeu/ui5-keyboard/commit/c6e407be320d5e9e18ddfe65973118e89a1a94a4))


### Performance Improvements

* **ci:** cut CI minutes with native Playwright and Actions settings ([54097f3](https://github.com/wridgeu/ui5-keyboard/commit/54097f390649309827b04df9cb6629a0bc8ab6fc))
* **responsive:** observe root size with ResizeObserver instead of ResizeHandler ([f40e33f](https://github.com/wridgeu/ui5-keyboard/commit/f40e33f58b03379ecaa73af955dcd13f2feb44e0)), closes [#180](https://github.com/wridgeu/ui5-keyboard/issues/180)
