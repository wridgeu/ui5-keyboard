import CustomLayout from "ui5/kiosk/CustomLayout";
import KioskKeyboard from "ui5/kiosk/KioskKeyboard";
import Input from "sap/m/Input";
import { placeAndWait, waitForRender, tapKey, getRenderedKeyLabel, getRequiredKeyElement } from "./test-helpers";
import type { LayoutDefinition } from "ui5/kiosk/types";

// #176: CapsLock is an uppercase mode, not a Shift alias. Integration cover for
// the one thing the shiftedGlyph and key-labels suites cannot show between them:
// the cap a key renders and the character it emits agree. The layout pairs an
// uncased shiftValue (the arabic digit row) with a cased one (a qwerty-es accent).
const layout: LayoutDefinition = [
  [
    { value: "1", shiftValue: "١" },
    { value: "e", shiftValue: "é" },
    { value: "{shift}", type: "modifier" },
  ],
];

async function makeKeyboard(): Promise<{ kb: KioskKeyboard; input: Input }> {
  const input = new Input({ value: "" });
  input.placeAt("qunit-fixture");
  const kb = new KioskKeyboard({
    controls: [input.getId()],
    customLayouts: [new CustomLayout({ name: "qwerty", rows: layout })],
    layout: "qwerty",
  });
  await placeAndWait(kb);
  input.focus();
  (input.getFocusDomRef() as HTMLInputElement).setSelectionRange(0, 0);
  return { kb, input };
}

function cleanup(kb: KioskKeyboard, input: Input): void {
  input.destroy();
  kb.destroy();
  const fixture = document.getElementById("qunit-fixture");
  if (fixture) fixture.innerHTML = "";
}

/** Engages CapsLock via two rapid {shift} taps (double-tap within the window). */
async function engageCapsLock(kb: KioskKeyboard): Promise<void> {
  tapKey(kb, "{shift}");
  tapKey(kb, "{shift}");
  await waitForRender();
}

QUnit.module("KioskKeyboard - CapsLock is uppercase-mode, not a Shift alias (#176)", {
  afterEach() {
    const fixture = document.getElementById("qunit-fixture");
    if (fixture) fixture.innerHTML = "";
  },
});

QUnit.test("CapsLock + a digit key keeps the digit, cap and emit agreeing", async (assert) => {
  const { kb, input } = await makeKeyboard();

  await engageCapsLock(kb);

  assert.strictEqual(getRenderedKeyLabel(kb, "1"), "1", "the cap keeps the digit under CapsLock");

  tapKey(kb, "1");
  assert.strictEqual(input.getValue(), "1", "CapsLock + 1 inserts 1, not the Arabic-Indic ١");

  cleanup(kb, input);
});

QUnit.test("CapsLock + an accented-letter shiftValue uppercases it", async (assert) => {
  const { kb, input } = await makeKeyboard();

  await engageCapsLock(kb);

  assert.strictEqual(getRenderedKeyLabel(kb, "e"), "É", "the cap shows the uppercased accent");

  tapKey(kb, "e");
  assert.strictEqual(input.getValue(), "É", "CapsLock + e inserts É, keeping accent access");

  cleanup(kb, input);
});

QUnit.test("Shift+Enter (transient Shift) on a digit key emits shiftValue even under CapsLock", async (assert) => {
  const { kb, input } = await makeKeyboard();

  await engageCapsLock(kb);
  const digitKey = getRequiredKeyElement(kb, "1");
  digitKey.focus();

  // Trigger UI5's onsapselectmodifiers with Shift held (transient Shift over CapsLock).
  (kb as unknown as { onsapselectmodifiers: (e: unknown) => void }).onsapselectmodifiers({
    target: digitKey,
    shiftKey: true,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    preventDefault() {},
  });

  assert.strictEqual(input.getValue(), "١", "Explicit Shift+Enter emits the key's shiftValue despite CapsLock");

  cleanup(kb, input);
});

QUnit.test("setLayout(null / undefined) resets to default qwerty without throwing", async (assert) => {
  const kb = new KioskKeyboard({ layout: "numpad" });
  await placeAndWait(kb);
  assert.strictEqual(kb.getLayout(), "numpad", "precondition: non-default layout active");

  kb.setLayout(undefined);
  assert.strictEqual(kb.getLayout(), "qwerty", "setLayout(undefined) restores default qwerty");

  kb.setLayout("numpad");
  kb.setLayout(null);
  assert.strictEqual(kb.getLayout(), "qwerty", "setLayout(null) restores default qwerty");

  kb.destroy();
});
