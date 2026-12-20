import { UnhandledReason } from "../library";
import type { HotkeyRegistrationInfo } from "../types";
import { toRegistrationInfo } from "./registration-options";
import type { HotkeyRegistration } from "./types";

/** Most specific reason recorded for the unhandled callback. */
export interface SkipInfo {
  reason: UnhandledReason;
  registration?: HotkeyRegistrationInfo;
}

// Suspension skips matching entirely. It never competes with these reasons.
const SKIP_PRIORITY: ReadonlyMap<UnhandledReason, number> = new Map([
  [UnhandledReason.NoMatch, 0],
  [UnhandledReason.TargetMismatch, 1],
  [UnhandledReason.RepeatIgnored, 2],
  [UnhandledReason.InputSuppressed, 3],
  [UnhandledReason.PopupSuppressed, 4],
  [UnhandledReason.Disabled, 5],
]);

export function recordSkip(
  skipInfo: SkipInfo | null | undefined,
  reason: UnhandledReason,
  registration: HotkeyRegistration,
  enabled?: boolean,
): void {
  if (skipInfo && (SKIP_PRIORITY.get(reason) ?? -1) > (SKIP_PRIORITY.get(skipInfo.reason) ?? -1)) {
    skipInfo.reason = reason;
    skipInfo.registration = toRegistrationInfo(registration, enabled);
  }
}
