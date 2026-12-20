# Changelog

## [0.4.0](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.3.0...kiosk-keyboard-webc-v0.4.0) (2026-12-20)


### Features

* **hotkeys:** native FLP/UI5 priority, lifecycle hardening, and modern FLP sandbox ([#380](https://github.com/wridgeu/ui5-keyboard/issues/380)) ([33905b0](https://github.com/wridgeu/ui5-keyboard/commit/33905b02f972a0d1e542bc5331a53ad3c4003dc3))

## [0.3.0](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.5...kiosk-keyboard-webc-v0.3.0) (2026-12-14)


### ⚠ BREAKING CHANGES

* ui5-lib-hotkeys and ui5-lib-kiosk-keyboard now publish their staged dist/ output as the npm package root. Deep static paths moved from dist/resources/ui5/{namespace} to resources/ui5/{namespace}, and ui5.yaml is no longer shipped in the published npm tarballs.

### Features

* publish native UI5 dist roots, emit declarations, and clean docs ([#376](https://github.com/wridgeu/ui5-keyboard/issues/376)) ([5998cdb](https://github.com/wridgeu/ui5-keyboard/commit/5998cdb1575d4eff8ff8821947faf566cc6c0dd6))

## [0.2.5](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.4...kiosk-keyboard-webc-v0.2.5) (2026-12-01)


### Bug Fixes

* address 2026-12-01 end-to-end repository review findings ([27c6a4f](https://github.com/wridgeu/ui5-keyboard/commit/27c6a4fff0d07edef58243d9305bbb6535ed7fec))
* **webc:** support tag scoping, autoCompact reset, and pre-connect aria-controls ([dc14b30](https://github.com/wridgeu/ui5-keyboard/commit/dc14b30ee2cf4fba6bc26c67717c5775b7c45a4a))

## [0.2.4](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.3...kiosk-keyboard-webc-v0.2.4) (2026-11-29)


### Bug Fixes

* address full repo review findings across hotkeys, kiosk, webc, demo, and tooling ([0e43666](https://github.com/wridgeu/ui5-keyboard/commit/0e436667ea41d820893692a46de387602f51ad78))
* **webc:** filter non-text inputs, fix Shadow DOM focus, and align parity ([8d0367a](https://github.com/wridgeu/ui5-keyboard/commit/8d0367ae9d3519ba27463e34d6c10c90ba3d3dc2))


### Code Refactoring

* deduplicate target, highlight, and timer helpers and tighten focusout test ([cedd17d](https://github.com/wridgeu/ui5-keyboard/commit/cedd17defae29fc8395087b5eec71cc84bebc278))

## [0.2.3](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.2...kiosk-keyboard-webc-v0.2.3) (2026-11-24)


### Bug Fixes

* address repo-wide review findings across hotkeys, kiosk, webc, and CI ([67b0efa](https://github.com/wridgeu/ui5-keyboard/commit/67b0efa9bd3bafe88912a402e483248f9168c647))
* **webc:** fix shifted middleware input, close cleanup, peer auto-show, and scoped i18n ([a1a0a43](https://github.com/wridgeu/ui5-keyboard/commit/a1a0a43357cd77e1a6ac9d2f76843edaf4808b38))

## [0.2.2](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.1...kiosk-keyboard-webc-v0.2.2) (2026-11-23)


### Code Refactoring

* **kiosk,webc:** define VariantTable in types.ts ([e41891b](https://github.com/wridgeu/ui5-keyboard/commit/e41891b0e72ea75f6de4728a4151d3a5fec16759))
* **kiosk,webc:** define VariantTable in types.ts ([cc89dc4](https://github.com/wridgeu/ui5-keyboard/commit/cc89dc42ce0b3c2ff61ad9a2d34e410232cc9e03))
* **kiosk,webc:** stop exporting resolveInputOrTextarea for tests ([6c45b70](https://github.com/wridgeu/ui5-keyboard/commit/6c45b7074709bf18278eeef263315c836888bc45))
* **kiosk,webc:** stop exporting resolveInputOrTextarea for tests ([c22e75c](https://github.com/wridgeu/ui5-keyboard/commit/c22e75cafd39db18fc0136466b7643abd97b9ef0))

## [0.2.1](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.2.0...kiosk-keyboard-webc-v0.2.1) (2026-11-22)


### Bug Fixes

* **auto-repeat:** honour a stop or restart issued from inside the repeat callback ([4e469e6](https://github.com/wridgeu/ui5-keyboard/commit/4e469e622d5e373e93f0641c1f3dd1b0849f8598))
* **hangul-compose:** end the composition when another writer changed the target ([9f484ed](https://github.com/wridgeu/ui5-keyboard/commit/9f484edc56345812a2cc115a0c0ea275edccc411))
* **twins:** auto-repeat and hangul-compose state fixes from the audit ([f753dc7](https://github.com/wridgeu/ui5-keyboard/commit/f753dc7b09ba01b9605c9ee129a307bffa5600b6))
* **webc:** detect the keyboard type from the authored inputmode on refocus ([2ad2945](https://github.com/wridgeu/ui5-keyboard/commit/2ad2945508328945afdeeddee2501828e4330d5a))
* **webc:** drop a secondary layout pick on a target switch ([f37d716](https://github.com/wridgeu/ui5-keyboard/commit/f37d7164d2f6256b032e4b336b385238c7298cbe))
* **webc:** end the composition when setTargetElement switches inputs ([67c7008](https://github.com/wridgeu/ui5-keyboard/commit/67c700869b7a2a7d1e5af10cd3e17fda4342e865))
* **webc:** keep a detached keyboard inert and reflect every open write ([2e55eee](https://github.com/wridgeu/ui5-keyboard/commit/2e55eeeb46cdc57f7026b50acb8fd12da8660bed))
* **webc:** keep the physical-key mirror off native F-key dispatches ([7bab9bc](https://github.com/wridgeu/ui5-keyboard/commit/7bab9bc8ce128d4c96e9ef2d0d5e08c186d7cc71))
* **webc:** let only a press's own release swallow its trailing click ([89ede9a](https://github.com/wridgeu/ui5-keyboard/commit/89ede9a5cf19c28278cb9d62df1ed3427b30ff95))
* **webc:** make LayoutState the only owner of the auto-compact verdict ([1ff9180](https://github.com/wridgeu/ui5-keyboard/commit/1ff9180ff2806a8a09a3e8b2a71da35f384ad72f))
* **webc:** state-machine fixes and target-switch layout reset from the audit ([c4544a2](https://github.com/wridgeu/ui5-keyboard/commit/c4544a29d21f0e4db7d2355231c27a83d30c6b43))


### Code Refactoring

* **webc:** route every target change through one retarget transition ([571e1fe](https://github.com/wridgeu/ui5-keyboard/commit/571e1fea75544a18eb34914b1a8e96a3180255ba))

## [0.2.0](https://github.com/wridgeu/ui5-keyboard/compare/kiosk-keyboard-webc-v0.1.0...kiosk-keyboard-webc-v0.2.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* **keyboard:** `layoutChange` / `layout-change` no longer carry `requestedLayout` or `autoDetected`. Persist `layout` (the intent) where you persisted `requestedLayout`; read `effectiveLayout` for what renders; branch on `reason` where you branched on `autoDetected` ("width", "keyboardType" and "layouts" were auto-detected). In the UI5 control, `layout` / `getLayout()` now hold the intent rather than the layout on screen: read `getEffectiveLayout()` for what renders. A secondary `{layout:*}` pick no longer writes `layout`, and `setLayout()` with the current value is a no-op - call `resetLayout()` to drop a secondary pick. In the web component a primary `{layout:*}` pick now writes and reflects `layout`, and `layout-change` also fires for a change the `layout` attribute asked for.
* **keyboard:** a request while autoCompact holds the keyboard narrow fires one layout-change naming the layout that renders (e.g. home-c) instead of one for the request and one for the counterpart a frame later. autoDetected is now false only when what renders is exactly what was requested; a request rendered as its compact counterpart reports true. Every layout-change carries a new requestedLayout naming the layout last asked for; consumers that persisted the layout from autoDetected: false events should persist requestedLayout from any event.

### Features

* **keyboard:** derive the webc rendered layout from its inputs ([25a47b8](https://github.com/wridgeu/ui5-keyboard/commit/25a47b86e1f6115db23b5e2b8744ea6eeb5c7bcb))
* **keyboard:** separate the layout intent from the effective layout ([41621c6](https://github.com/wridgeu/ui5-keyboard/commit/41621c69e4c7c092cfe39f4afe6cfae8059cad95))


### Bug Fixes

* **keyboard:** apply the switch effects to every effective-layout change ([ba3f65f](https://github.com/wridgeu/ui5-keyboard/commit/ba3f65f8ee2b68ec509fe0b94ad8a608bf35ebf8))
* **keyboard:** break the shift double-tap on any key in between ([09cf7da](https://github.com/wridgeu/ui5-keyboard/commit/09cf7da356bf75d358f55a067c0c6fa8d549539e))
* **keyboard:** cancel a held key press when the layout switches ([ccd608e](https://github.com/wridgeu/ui5-keyboard/commit/ccd608e886a72407258f9579b213a1fb03ee0e66))
* **keyboard:** cancel a held key press when the layout switches ([d13b8db](https://github.com/wridgeu/ui5-keyboard/commit/d13b8dbdcb15df38962f809c6fbc7cd3368d7e29))
* **keyboard:** check write-time diagnostics once per input ([7a53bc5](https://github.com/wridgeu/ui5-keyboard/commit/7a53bc51b361230c8de8eaee807c82f99bcf5507))
* **keyboard:** check write-time diagnostics once per input ([899a7c9](https://github.com/wridgeu/ui5-keyboard/commit/899a7c95cb253f42d6ba48a591e61f0f4a4cca6b))
* **keyboard:** close the shift double-tap window on every non-shift key ([d910ae4](https://github.com/wridgeu/ui5-keyboard/commit/d910ae4294a7f7e96065fea0d79fb0a4a795aff8))
* **keyboard:** return focus to the target input after a pointer variant pick ([7e864ec](https://github.com/wridgeu/ui5-keyboard/commit/7e864eccbed2524fa174cbe4b419f36bcc6ea3f8))
* **keyboard:** return focus to the target input after a pointer variant pick ([8e82b05](https://github.com/wridgeu/ui5-keyboard/commit/8e82b055a6188a46002d07de0bcc9e7ba0452257))
* **styles:** shrink the key floor only as far as a full row needs ([6c6dfb8](https://github.com/wridgeu/ui5-keyboard/commit/6c6dfb88738cafaf3dacbe2e01e6bce42465d8f3))
* **styles:** shrink the key floor only as far as a full row needs ([a4fbf79](https://github.com/wridgeu/ui5-keyboard/commit/a4fbf7959a1a256b9a42d1d30deaf47187645155))
* **webc:** report failing assertions on dom nodes instead of hanging wtr ([9f46bd4](https://github.com/wridgeu/ui5-keyboard/commit/9f46bd40d45f60bf392be80c034fe3756b96e8bf))
* **webc:** report failing assertions on dom nodes instead of hanging wtr ([6c525d4](https://github.com/wridgeu/ui5-keyboard/commit/6c525d473802ac734e7db5ab7befa5718c54fffb))

## 0.1.0 (2026-09-13)


### ⚠ BREAKING CHANGES

* **keyboard:** replace the four instance properties with a customLayouts slot ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216))
* **keyboard:** layer the variant defaults tier under named entries ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216))
* **kiosk-webc:** consumers styling KioskKeyboard.DOM.classes.hostCqShort / hostCqTiny (kiosk-keyboard--cq-short / --cq-tiny) must migrate to kiosk-keyboard[cq-tier="short"] / [cq-tier="tiny"]. The contract exposes DOM.attributes.cqTier and DOM.cqTierValues.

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
* **keyboard:** replace the four instance properties with a customLayouts slot ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([539b637](https://github.com/wridgeu/ui5-keyboard/commit/539b637ea6f8496cbb4c4fa28fe449683d75203d))
* **keyboard:** report a `controls` entry that names no control ([#224](https://github.com/wridgeu/ui5-keyboard/issues/224)) ([0b484eb](https://github.com/wridgeu/ui5-keyboard/commit/0b484eb6874df20b4ec9db9d277b5ef21bc3df9f))
* **keyboard:** resolve accent variants through a per-instance table ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([b45a8c8](https://github.com/wridgeu/ui5-keyboard/commit/b45a8c879b1e2fe8f013497dd721347c2b22d6b9))
* **keyboard:** tier a layout against its compact form with autoCompact ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([5dbd74e](https://github.com/wridgeu/ui5-keyboard/commit/5dbd74e8a08edeb4cdebe6624895e3b0a49d139f))
* **keyboard:** variant hint, popup a11y, and a WCAG key target-size floor ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([c0809f5](https://github.com/wridgeu/ui5-keyboard/commit/c0809f575e447d1589f2587eeff4751698b4e7de))
* **kiosk-keyboard-webc:** name the built-in special keys as CSS parts ([#231](https://github.com/wridgeu/ui5-keyboard/issues/231)) ([52aa136](https://github.com/wridgeu/ui5-keyboard/commit/52aa136498eef7ca741452241b749caacab6383c))
* **kiosk-webc:** reflect the height tier as a cq-tier attribute, not host classes ([#192](https://github.com/wridgeu/ui5-keyboard/issues/192)) ([4e09e5b](https://github.com/wridgeu/ui5-keyboard/commit/4e09e5b29e6f06f4363fdd9fda01c00ab33696e5))
* **kiosk:** give the live region an announcement queue ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([6a2d168](https://github.com/wridgeu/ui5-keyboard/commit/6a2d1687c5a5df8660125515b10b3ff3e01c10d5))
* **kiosk:** type the per-instance override properties for consumption ([d4372a5](https://github.com/wridgeu/ui5-keyboard/commit/d4372a5ae6b5d9c5f91c65fe3eaa5fb04ade0996))
* **layouts:** put {shift} on the nav and fkeys layouts ([0dcb965](https://github.com/wridgeu/ui5-keyboard/commit/0dcb96526f47257c9d1eeba50a98e2d48949147c))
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
* **contract:** independent if-checks in checkAttributeParity, complete exportParts JSDoc, add H5 ([82936b8](https://github.com/wridgeu/ui5-keyboard/commit/82936b8c29bffedfb4e2d507e19334dc3c1786d8))
* converge how and when both twins read the Shift state ([#248](https://github.com/wridgeu/ui5-keyboard/issues/248), [#252](https://github.com/wridgeu/ui5-keyboard/issues/252), [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)) ([b57be97](https://github.com/wridgeu/ui5-keyboard/commit/b57be976769ace123f237dfe854cfe0add216a12))
* converge the one-shot Shift contract across both twins ([f31f4c0](https://github.com/wridgeu/ui5-keyboard/commit/f31f4c0df22a528d26dfd314f07c92ea35283d2d))
* **css:** paint the latched Shift on any {shift} key, in both twins ([3526586](https://github.com/wridgeu/ui5-keyboard/commit/3526586028a8db107a08a943f52b07bd75802fe7)), closes [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)
* **demo:** stop the demos overflowing and squeezing keys below a usable size ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([d9e7271](https://github.com/wridgeu/ui5-keyboard/commit/d9e727139d315d958968c9caad464c7a023d0ad2))
* detect a target claimed before the first focus ([4888700](https://github.com/wridgeu/ui5-keyboard/commit/48887008e739d0c87ad86180322f2389662787ce)), closes [#250](https://github.com/wridgeu/ui5-keyboard/issues/250)
* detect the keyboard type before suppression masks the signal ([3698090](https://github.com/wridgeu/ui5-keyboard/commit/369809023c5eb5cb22ac2a863c5aff2deb17a365)), closes [#250](https://github.com/wridgeu/ui5-keyboard/issues/250)
* end a keyboard press only on the key that began it ([3f4b855](https://github.com/wridgeu/ui5-keyboard/commit/3f4b855a345335cdb5b1752c8e3b329700fb03e3))
* finish the [#265](https://github.com/wridgeu/ui5-keyboard/issues/265) sweep - real coverage for three unguarded paths ([854a2e1](https://github.com/wridgeu/ui5-keyboard/commit/854a2e16d44847c44f5b35a28b111e92b6fbd45a))
* finish the [#265](https://github.com/wridgeu/ui5-keyboard/issues/265) sweep - real coverage for three unguarded paths ([a1faee0](https://github.com/wridgeu/ui5-keyboard/commit/a1faee02134869e7ca0f3f6421069b1ea7265df2))
* guard the Hangul composition path and clamp its commit ([e697441](https://github.com/wridgeu/ui5-keyboard/commit/e697441f0cfd4a4d0f047cb7a97286cebf8505dc)), closes [#249](https://github.com/wridgeu/ui5-keyboard/issues/249)
* honour maxlength and replace the selection when a composition opens ([e61974d](https://github.com/wridgeu/ui5-keyboard/commit/e61974d7b4c0e686d964dda06ac86a053dcd0fe4)), closes [#273](https://github.com/wridgeu/ui5-keyboard/issues/273)
* insert and delete through the platform so maxlength and undo survive ([#230](https://github.com/wridgeu/ui5-keyboard/issues/230)) ([#234](https://github.com/wridgeu/ui5-keyboard/issues/234)) ([9ec0770](https://github.com/wridgeu/ui5-keyboard/commit/9ec07701c5b1c393d049202d98dd5fa2c778e9c0))
* keep a disabled keyboard inert once a gesture is already running ([#251](https://github.com/wridgeu/ui5-keyboard/issues/251), [#256](https://github.com/wridgeu/ui5-keyboard/issues/256)) ([4e40ebd](https://github.com/wridgeu/ui5-keyboard/commit/4e40ebd50400e5e2487f5eb95d55abfb4f97e152))
* keep a disabled keyboard inert once a gesture is already running ([#251](https://github.com/wridgeu/ui5-keyboard/issues/251), [#256](https://github.com/wridgeu/ui5-keyboard/issues/256)) ([144f3fe](https://github.com/wridgeu/ui5-keyboard/commit/144f3febb00562ead8f8ac83053206f4dd64eba7))
* **keyboard-webc:** close a11y and packaging gaps in the web component ([0ca37aa](https://github.com/wridgeu/ui5-keyboard/commit/0ca37aa8e63054fcf44d95c55d89e18698ef02df))
* **keyboard-webc:** keep the variant popup's suppression, roving, and announcements honest ([a85c304](https://github.com/wridgeu/ui5-keyboard/commit/a85c30489645e1f4f1e30333005f92c97b0bb4cc))
* **keyboard-webc:** mirror generated assets non-destructively ([#165](https://github.com/wridgeu/ui5-keyboard/issues/165)) ([10c8a93](https://github.com/wridgeu/ui5-keyboard/commit/10c8a93f085dfe39d8cefd8c142da5b152b701df))
* **keyboard:** cap the narrow-width gap, floor 24 real px, keep the hint legible ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([ef18d44](https://github.com/wridgeu/ui5-keyboard/commit/ef18d44d14878ea51ff99f5f512805e6a8810ccf))
* **keyboard:** clear the keycap language on a layout switch, report a rejected entry once ([7b9be78](https://github.com/wridgeu/ui5-keyboard/commit/7b9be78ef2a19d4507072e9ae5c545977c65d662)), closes [#218](https://github.com/wridgeu/ui5-keyboard/issues/218)
* **keyboard:** drop aria-expanded from variant keys; cover forced-colors hint ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([58aeecf](https://github.com/wridgeu/ui5-keyboard/commit/58aeecf785cd992dd36d3d92f9170d463bdc49c3))
* **keyboard:** escape the non-ASCII in the new i18n bundle values ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([956f50e](https://github.com/wridgeu/ui5-keyboard/commit/956f50e892fd9ce196dec45ca426fa1bdb3c1648))
* **keyboard:** give Page Up/Down glyphs that read apart from the arrows ([a34eff3](https://github.com/wridgeu/ui5-keyboard/commit/a34eff38ab10f7a5292448047a5a05a811c848be)), closes [#221](https://github.com/wridgeu/ui5-keyboard/issues/221)
* **keyboard:** honor a descriptor's `secondary: false` over the built-in flag ([2fb60f1](https://github.com/wridgeu/ui5-keyboard/commit/2fb60f1d066413994d9808ce5f21874f7f247a98))
* **keyboard:** identify the close a stale afterClose belongs to ([#175](https://github.com/wridgeu/ui5-keyboard/issues/175)) ([78d6aca](https://github.com/wridgeu/ui5-keyboard/commit/78d6aca0bbb91892c41f965a89bee5ce7808ed77))
* **keyboard:** keep a composition alive across an unrelated middleware swap ([5a5f2c2](https://github.com/wridgeu/ui5-keyboard/commit/5a5f2c2f178eed6c7b1a3c3b2cc3471a2a9ac1a8))
* **keyboard:** keep accent options in one row up to 92vw ([dd6bb49](https://github.com/wridgeu/ui5-keyboard/commit/dd6bb491120a2e28bd53ebde1125c95a4ee1218d))
* **keyboard:** keep Arabic keycaps in the isolated letter form ([0a4899a](https://github.com/wridgeu/ui5-keyboard/commit/0a4899aced91b731a50be7f74989eee662eccbf4))
* **keyboard:** keep docked keyboard open when the accent-variant popup opens ([ef384e9](https://github.com/wridgeu/ui5-keyboard/commit/ef384e9e184cce2019778f5e4cee0984a49ffc86))
* **keyboard:** keep the variant popup's gestures and lookups honest ([b184010](https://github.com/wridgeu/ui5-keyboard/commit/b184010b54c2b180da28f10f7d51f7e076fbfe9d))
* **keyboard:** keep variant aria-expanded correct across re-render ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([ec91309](https://github.com/wridgeu/ui5-keyboard/commit/ec91309459a6926d04230d7a6ac960474e6435b6))
* **keyboard:** keep word labels legible at narrow key widths ([#206](https://github.com/wridgeu/ui5-keyboard/issues/206), [#205](https://github.com/wridgeu/ui5-keyboard/issues/205)) ([dd117a5](https://github.com/wridgeu/ui5-keyboard/commit/dd117a5c7df72f64c565ee2686f96f26e53810d2))
* **keyboard:** key the keycap language on label provenance, not key type ([d0d13c9](https://github.com/wridgeu/ui5-keyboard/commit/d0d13c9bcd68126e4081c6b4f15b716606805e92))
* **keyboard:** make CapsLock uppercase-mode instead of a Shift alias ([#176](https://github.com/wridgeu/ui5-keyboard/issues/176)) ([0dad484](https://github.com/wridgeu/ui5-keyboard/commit/0dad4843880eaa3167a6b64dd01937a09193015b))
* **keyboard:** merge accent-variant tables and close the validation holes ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([9301caf](https://github.com/wridgeu/ui5-keyboard/commit/9301cafa77f1729ba4b2c9605135a5d087a26bb3))
* **keyboard:** mirror the variant popup in RTL and group its options as a toolbar ([f9c9a35](https://github.com/wridgeu/ui5-keyboard/commit/f9c9a35e82eced3a62fbb8ae4feb781d902c943e))
* **keyboard:** paint accent-option cells at the full key height, evenly inset ([81d4f73](https://github.com/wridgeu/ui5-keyboard/commit/81d4f73e257ddd3eeacdc5be37123d3623900a98))
* **keyboard:** paint the variant hint at every width; floor yields to reachability ([#187](https://github.com/wridgeu/ui5-keyboard/issues/187)) ([84d0adf](https://github.com/wridgeu/ui5-keyboard/commit/84d0adf61671da0c687e95cebb719cdc0320c4de))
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
* **keyboard:** warn on an unregistered layout in the webc twin ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([730989d](https://github.com/wridgeu/ui5-keyboard/commit/730989d221e7c243fc5a2975b5a2dcf5755033b2))
* **kiosk-keyboard-webc:** claim every id on a peer's controls list ([e447597](https://github.com/wridgeu/ui5-keyboard/commit/e447597a18cb42290f15b99c2281d4a0582634d3))
* **kiosk-webc:** anchor the variant popup by grid coordinate ([423b145](https://github.com/wridgeu/ui5-keyboard/commit/423b1454a0849bdef254df5b23ccc8795b2288ea))
* **kiosk-webc:** drop the never-applied narrow+short font cap ([7f0f785](https://github.com/wridgeu/ui5-keyboard/commit/7f0f7852816782301d5a9afb93c5aeb0fd265e02))
* **kiosk-webc:** include the root border in the natural height ([#190](https://github.com/wridgeu/ui5-keyboard/issues/190)) ([6c4e1a0](https://github.com/wridgeu/ui5-keyboard/commit/6c4e1a0125521fb33114790f6f680ddf4ca396aa))
* **kiosk:** classify empty {layout:}/{fkey:} tokens as unknown ([468710d](https://github.com/wridgeu/ui5-keyboard/commit/468710d2e1f2dfe640492a7ac00f507a5a70a489))
* **kiosk:** dead 'ABC' key on numeric keyboards; CI node_modules cache; release-please initial-version ([5769318](https://github.com/wridgeu/ui5-keyboard/commit/576931822ac85ce7b447e375c877985b41c4f477))
* **kiosk:** ship the ARIA_SHIFT_OFF key and stop banking detached announcements ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([4333214](https://github.com/wridgeu/ui5-keyboard/commit/4333214aeecfaece0b59c75694250fdf29f8b940))
* **kiosk:** tier on the granted border box; document numpad guard asymmetry ([#193](https://github.com/wridgeu/ui5-keyboard/issues/193), [#194](https://github.com/wridgeu/ui5-keyboard/issues/194)) ([90303d5](https://github.com/wridgeu/ui5-keyboard/commit/90303d55c9981133be8a8c5d0404abba3624790b))
* let the depress outrank the focus lift on a keyboard-activated key ([bf74ae4](https://github.com/wridgeu/ui5-keyboard/commit/bf74ae4918def0ac1072b37322b51b68e3a2fb82))
* library bugs from the QA sweeps ([#296](https://github.com/wridgeu/ui5-keyboard/issues/296), [#302](https://github.com/wridgeu/ui5-keyboard/issues/302), [#306](https://github.com/wridgeu/ui5-keyboard/issues/306), [#297](https://github.com/wridgeu/ui5-keyboard/issues/297)) ([e61e109](https://github.com/wridgeu/ui5-keyboard/commit/e61e1097a247b182ff414b87f69fc76d8f2c1b5f))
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
* **webc:** announce through the framework's light-DOM live region ([4e11d6f](https://github.com/wridgeu/ui5-keyboard/commit/4e11d6f9bb743ed47ee712f0c7cef2ecb4341a95))
* **webc:** announce through the framework's light-DOM live region ([602ea37](https://github.com/wridgeu/ui5-keyboard/commit/602ea3766000b32363557e01ecdb3f593a18d5fe))
* **webc:** apply open and arm listeners once the element is connected ([940c9ff](https://github.com/wridgeu/ui5-keyboard/commit/940c9ff5215209ae0230ae42e505f35f5013aed1))
* **webc:** apply open and arm listeners once the element is connected ([0d8f504](https://github.com/wridgeu/ui5-keyboard/commit/0d8f50425606fb6ea71746e176568b5ecc1a6f0b))
* **webc:** export package.json and gate the generated assets in the smoke test ([d35ab42](https://github.com/wridgeu/ui5-keyboard/commit/d35ab4264f0a44d972bf3f049038487face2353d))
* **webc:** gate the key hover arms on a hovering primary pointer ([#286](https://github.com/wridgeu/ui5-keyboard/issues/286)) ([908fd33](https://github.com/wridgeu/ui5-keyboard/commit/908fd33c1eb608123b9dde5f8f5dd7e335558a53))
* **webc:** give a reused key the same tooltip state as a freshly mounted one ([251560a](https://github.com/wridgeu/ui5-keyboard/commit/251560a13656ce7ef1c851aa34207fcb0f947c5f)), closes [#219](https://github.com/wridgeu/ui5-keyboard/issues/219)
* **webc:** idempotent inputmode suppression and pre-render value normalisation ([#288](https://github.com/wridgeu/ui5-keyboard/issues/288), [#289](https://github.com/wridgeu/ui5-keyboard/issues/289)) ([be270bd](https://github.com/wridgeu/ui5-keyboard/commit/be270bd0993e8cb7716f82b382b04306551ecf51))
* **webc:** keep SAP key icons in the key's own color and size ([#210](https://github.com/wridgeu/ui5-keyboard/issues/210)) ([3fcb346](https://github.com/wridgeu/ui5-keyboard/commit/3fcb3465d478ddbf776b1787010abb364eaeaade))
* **webc:** let an in-handler keyboardType claim survive resetKeyboardType() ([e242c1d](https://github.com/wridgeu/ui5-keyboard/commit/e242c1dbc3c50b32206912ac128d924f5667f30e))
* **webc:** make inputmode suppression idempotent per instance ([#288](https://github.com/wridgeu/ui5-keyboard/issues/288)) ([370f577](https://github.com/wridgeu/ui5-keyboard/commit/370f577bc080b509fbedaa22d1164af842c61281))
* **webc:** normalise pre-render property values on the first render ([#289](https://github.com/wridgeu/ui5-keyboard/issues/289)) ([eec418e](https://github.com/wridgeu/ui5-keyboard/commit/eec418eca1a334db5284f81cfc77a2b9144c855b))
* **webc:** open the keyboard once when connect runs twice ([f620a09](https://github.com/wridgeu/ui5-keyboard/commit/f620a094060e97ae70a042f35bb12c9c78f3f2c8))
* **webc:** reject a non-function i18n resolver at the setter ([6fd9fa8](https://github.com/wridgeu/ui5-keyboard/commit/6fd9fa8a9098995fdffe67ab90a871d3f2b5325b)), closes [#259](https://github.com/wridgeu/ui5-keyboard/issues/259)
* **webc:** report a keyboardType reset as not auto-detected ([986bf95](https://github.com/wridgeu/ui5-keyboard/commit/986bf95150ad709864039c6076929cd3d38742b6))
* **webc:** seed the base layout from the locale when the layout attribute names a secondary layout ([526ab33](https://github.com/wridgeu/ui5-keyboard/commit/526ab33a376b3f1e2ffacd3a254152b4270516b9)), closes [#296](https://github.com/wridgeu/ui5-keyboard/issues/296)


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
* **keyboard-webc:** address review of reset() ([#199](https://github.com/wridgeu/ui5-keyboard/issues/199)) ([87fef5d](https://github.com/wridgeu/ui5-keyboard/commit/87fef5de6a66bf837f4e1c6670a315d9df6b951a))
* **keyboard-webc:** move accent-variant popup orchestration into its controller ([9af4249](https://github.com/wridgeu/ui5-keyboard/commit/9af424939617750af16c3cc95a6582089a59e80a))
* **keyboard-webc:** resolve generated assets via Vite plugin, drop the copy ([#165](https://github.com/wridgeu/ui5-keyboard/issues/165)) ([b9c52ac](https://github.com/wridgeu/ui5-keyboard/commit/b9c52ac48e4733fe6233450a97ed7f786fbc7087))
* **keyboard:** bind the fold once per resolution path ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([d805294](https://github.com/wridgeu/ui5-keyboard/commit/d8052945be1d22791228ca39598cf9c232a4ccea))
* **keyboard:** dedupe variant-open label build and inline single-caller notifyClosed ([937d9ac](https://github.com/wridgeu/ui5-keyboard/commit/937d9ac896768f11fe782934497525afc35ac623))
* **keyboard:** deslop the autoCompact and ja-kana-compact work ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([7c30238](https://github.com/wridgeu/ui5-keyboard/commit/7c30238834c6fcd768366921e253447627630fc7))
* **keyboard:** deslop the customLayouts branch ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([36688e8](https://github.com/wridgeu/ui5-keyboard/commit/36688e82e3622fe1b83735b5610e8314669f1b89))
* **keyboard:** hoist the warning capture, drop the unregistered-layout log ([2b63223](https://github.com/wridgeu/ui5-keyboard/commit/2b63223493a461bf82b51d97018def05eec82c62))
* **keyboard:** open the variant popup with an honest single-shot hold timer ([e8281c6](https://github.com/wridgeu/ui5-keyboard/commit/e8281c6b14d2868df42d96bf33cf52f9181baac7))
* **keyboard:** read the built-in layout names once, not per diagnostic ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([980d413](https://github.com/wridgeu/ui5-keyboard/commit/980d413a2e85f69fdaa5490609941210468a2b88))
* **keyboard:** read the locale owner off the map the fold already writes ([#216](https://github.com/wridgeu/ui5-keyboard/issues/216)) ([07ee056](https://github.com/wridgeu/ui5-keyboard/commit/07ee05648b3a1e225e67575294f57fbc42331129))
* **keyboard:** state the variant contract once instead of four times ([19767d8](https://github.com/wridgeu/ui5-keyboard/commit/19767d8376cba0b113fbca94fc0854c97c103cee))
* **keyboard:** tighten accent-variant option sizing ([#164](https://github.com/wridgeu/ui5-keyboard/issues/164)) ([6fe625f](https://github.com/wridgeu/ui5-keyboard/commit/6fe625f25f74241304d0b4d0d1decc7b6aaee831))
* **keyboard:** unify Shift/Caps key resolution behind shiftedGlyph ([#169](https://github.com/wridgeu/ui5-keyboard/issues/169)) ([b90272f](https://github.com/wridgeu/ui5-keyboard/commit/b90272f219903be5d6d4a3e97f596d85e0d68e90))
* **kiosk-keyboard-webc:** make keyPart's KeyAction switch exhaustive ([b822e0a](https://github.com/wridgeu/ui5-keyboard/commit/b822e0a16397ad08e6a73e2bb510076a7095d318))
* **kiosk:** detach listeners through AbortSignal, drop unused exports ([#174](https://github.com/wridgeu/ui5-keyboard/issues/174)) ([0241141](https://github.com/wridgeu/ui5-keyboard/commit/024114122bc91bd7a3805fb71fabe84923e4de00))
* **kiosk:** drop redundant `as const` on the nav enter key type ([3cabcdf](https://github.com/wridgeu/ui5-keyboard/commit/3cabcdfb1f41aeb2cff27e018edcf8498280c684))
* **kiosk:** hoist NAV_KEY_NAMES into the drift-checked core ([a9e340e](https://github.com/wridgeu/ui5-keyboard/commit/a9e340ee04c9c2cc4d74910822c9485d368dd27a))
* **kiosk:** move base-switch reconciliation into the drift-checked core ([95b2b6d](https://github.com/wridgeu/ui5-keyboard/commit/95b2b6d58f7d8e7d53f2373060ce367245032f02))
* **middleware:** byte-check hangul-compose by hoisting its commit step ([f795f7a](https://github.com/wridgeu/ui5-keyboard/commit/f795f7abb62d26ddd38a77602ad31ae4e78a6e2a))
* **middleware:** drop a dead conjunct and align the hangul twins ([b62c4fc](https://github.com/wridgeu/ui5-keyboard/commit/b62c4fc32388c360dad823e714a1b4160993c5a0))
* narrow the click event by instanceof instead of casting ([b06a45f](https://github.com/wridgeu/ui5-keyboard/commit/b06a45fd4aaa69c2ac1ad5eb3b5b50f60266d933))
* read the composition flag directly instead of through a getter ([7580996](https://github.com/wridgeu/ui5-keyboard/commit/75809968c57ae98a0863069028be2cd717412951))
* **responsive:** deslop the twin alignment and finish webc parity ([#180](https://github.com/wridgeu/ui5-keyboard/issues/180)) ([7b00af0](https://github.com/wridgeu/ui5-keyboard/commit/7b00af0fae4e2dfcbb8d927e98e28fe77bd1d1fd))
* spend the one-shot Shift once per click, not once per branch ([3b4f06f](https://github.com/wridgeu/ui5-keyboard/commit/3b4f06f479cb0feff08af902a8faa79efa5c8ed4))
* split the thirteen functions the complexity rule flags ([c6e407b](https://github.com/wridgeu/ui5-keyboard/commit/c6e407be320d5e9e18ddfe65973118e89a1a94a4))
* **webc:** drop the icon-element box so it converges with kiosk ([#203](https://github.com/wridgeu/ui5-keyboard/issues/203)) ([cd91b49](https://github.com/wridgeu/ui5-keyboard/commit/cd91b49b0cfd82dd6af279bd3c1c320957450bc4))
* **webc:** own the first-render flag instead of reading the framework field ([90e92fe](https://github.com/wridgeu/ui5-keyboard/commit/90e92fe9827387746354294272b1718cc5710709))
* **webc:** trim the hover-gate comment and reuse the hover helper ([8c05593](https://github.com/wridgeu/ui5-keyboard/commit/8c055937cf39d46fcc28da499121840679ae35fd))
* **webc:** use the warnings helper and drop a cast in the lifecycle tests ([db5d4c5](https://github.com/wridgeu/ui5-keyboard/commit/db5d4c5b3541d4b7f17d2cd1982154b19456ec3d))
* **webc:** validate the enum properties in their setters ([02a0abf](https://github.com/wridgeu/ui5-keyboard/commit/02a0abf359df9de1ad3305aa3862af6123dbe7d0))


### Performance Improvements

* **ci:** cut CI minutes with native Playwright and Actions settings ([54097f3](https://github.com/wridgeu/ui5-keyboard/commit/54097f390649309827b04df9cb6629a0bc8ab6fc))
* **responsive:** observe root size with ResizeObserver instead of ResizeHandler ([f40e33f](https://github.com/wridgeu/ui5-keyboard/commit/f40e33f58b03379ecaa73af955dcd13f2feb44e0)), closes [#180](https://github.com/wridgeu/ui5-keyboard/issues/180)
