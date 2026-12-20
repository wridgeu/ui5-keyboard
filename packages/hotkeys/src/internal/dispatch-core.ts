import { UnhandledReason } from "../library";
import { matchesKeyboardEvent } from "./match";
import { resolveIgnoreInputs } from "./dom";
import { isChordEnabled } from "./registration-options";
import type { HotkeyRegistration } from "./types";
import { recordSkip, type SkipInfo } from "./skip-reason";

export interface KeyContext {
  event: KeyboardEvent;
  activeScope: string;
  isInput: boolean;
  popupOpen: boolean;
}

export interface MatchContext extends KeyContext {
  skipInfo: SkipInfo | null;
  eligible(reg: HotkeyRegistration): boolean;
}

export function findMatchInScope(
  registrations: readonly HotkeyRegistration[],
  { event, isInput, popupOpen, skipInfo, eligible }: MatchContext,
): HotkeyRegistration | null {
  for (const registration of registrations) {
    if (!eligible(registration)) continue;
    const opts = registration.options;

    if (!matchesKeyboardEvent(event, registration.parsedHotkey)) continue;

    const enabled = isChordEnabled(registration);
    // The predicate can remove or retarget this shortcut, or deactivate its component.
    if (!eligible(registration)) continue;
    if (!enabled) {
      recordSkip(skipInfo, UnhandledReason.Disabled, registration, false);
      continue;
    }

    if (isInput && resolveIgnoreInputs(opts.ignoreInputs, registration.parsedHotkey)) {
      recordSkip(skipInfo, UnhandledReason.InputSuppressed, registration, true);
      continue;
    }

    if (opts.suppressInPopups && popupOpen) {
      recordSkip(skipInfo, UnhandledReason.PopupSuppressed, registration, true);
      continue;
    }

    // A one-shot command still owns its repeats. Do not fall through to a
    // second shortcut or release the browser default while the key is held.
    return registration;
  }

  return null;
}
