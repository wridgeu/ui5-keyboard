import { KEY_DISPLAY_SYMBOLS, MAC_MODIFIER_SYMBOLS, STANDARD_MODIFIER_LABELS } from "./constants";
import { Platform } from "../library";
import { parseHotkey, parseSequenceSteps } from "./parse";
import { detectPlatform } from "./platform";

function formatStep(step: string, platform: Platform): string {
  const parsed = parseHotkey(step, platform);
  const keyDisplay = Object.hasOwn(KEY_DISPLAY_SYMBOLS, parsed.key) ? KEY_DISPLAY_SYMBOLS[parsed.key] : parsed.key;

  if (platform === Platform.Mac) {
    const modSymbols = parsed.modifiers.map((m) => MAC_MODIFIER_SYMBOLS[m]);
    return modSymbols.join("") + keyDisplay;
  }

  const modLabels = parsed.modifiers.map((m) => STANDARD_MODIFIER_LABELS[m]);
  return [...modLabels, keyDisplay].join("+");
}

/**
 * Format a hotkey or multi-step sequence string for display, using platform-appropriate symbols.
 *
 * - **macOS**: Uses symbols without separators - `⇧⌘S`
 * - **Windows/Linux**: Uses text labels with `+` separators - `Ctrl+Shift+S`
 * - **Sequences**: Formats each step and joins with spaces - `Ctrl+K Ctrl+S` / `⌘K ⌘S`
 *
 * Special keys (arrows, Enter, Escape, etc.) are replaced with display symbols
 * or short labels.
 *
 * @param hotkey - The hotkey or sequence string to format (e.g., "Mod+Shift+S", "Mod+K Mod+S").
 * @param platform - Override platform detection.
 * @returns The formatted display string.
 * @since 0.1.0
 */
export function formatForDisplay(hotkey: string, platform?: Platform): string {
  const p = platform ?? detectPlatform();
  const steps = parseSequenceSteps(hotkey);
  if (steps) {
    return steps.map((step) => formatStep(step, p)).join(" ");
  }
  return formatStep(hotkey, p);
}
