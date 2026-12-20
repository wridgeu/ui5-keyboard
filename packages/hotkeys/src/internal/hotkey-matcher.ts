import Log from "sap/base/Log";
import { GLOBAL_SCOPE, UnhandledReason } from "../library";
import type { HotkeyRegistrationInfo } from "../types";
import { observeRejection } from "./callbacks";
import { resolveIgnoreInputs } from "./dom";
import { matchesKeyboardEvent } from "./match";
import { isChordEnabled, toRegistrationInfo } from "./registration-options";
import type RegistrationStore from "./registration-store";
import type { HotkeyRegistration } from "./types";

const LOG_COMPONENT = "ui5.hotkeys.HotkeyManager";

/** Most specific reason recorded for the unhandled callback. */
export interface SkipInfo {
  reason: UnhandledReason;
  registration?: HotkeyRegistrationInfo;
}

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

// Suspension skips matching entirely; RepeatIgnored is written directly on the winning match.
const SKIP_PRIORITY: Readonly<Record<UnhandledReason, number>> = {
  [UnhandledReason.NoMatch]: 0,
  [UnhandledReason.TargetMismatch]: 1,
  [UnhandledReason.RepeatIgnored]: 2,
  [UnhandledReason.InputSuppressed]: 3,
  [UnhandledReason.PopupSuppressed]: 4,
  [UnhandledReason.Disabled]: 5,
  [UnhandledReason.Suspended]: -1,
};

export function recordSkip(
  skipInfo: SkipInfo | null | undefined,
  reason: UnhandledReason,
  registration: HotkeyRegistration,
  enabled?: boolean,
): void {
  if (skipInfo && SKIP_PRIORITY[reason] > SKIP_PRIORITY[skipInfo.reason]) {
    skipInfo.reason = reason;
    skipInfo.registration = toRegistrationInfo(registration, enabled);
  }
}

export function findMatchInScope(
  registrations: Iterable<HotkeyRegistration>,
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

function scopesFor(activeScope: string): string[] {
  return activeScope === GLOBAL_SCOPE ? [GLOBAL_SCOPE] : [activeScope, GLOBAL_SCOPE];
}

export default class HotkeyMatcher {
  constructor(private readonly _index: RegistrationStore) {}

  /** Active scope wins over global. Within each scope the innermost matching target wins. */
  matchTargeted(eventPath: EventTarget[], context: MatchContext): HotkeyRegistration | null {
    const pathSet = new Set(eventPath);
    const scopes = scopesFor(context.activeScope);
    for (const scope of scopes) {
      const match = this._matchScopeOnPath(scope, eventPath, pathSet, context);
      if (match) return match;
    }

    if (context.skipInfo) this._recordOffPathSkips(pathSet, scopes, context);
    return null;
  }

  matchUntargeted(context: MatchContext): HotkeyRegistration | null {
    for (const scope of scopesFor(context.activeScope)) {
      const match = findMatchInScope(this._index.getUntargetedRegistrations(scope), context);
      if (match) return match;
    }
    return null;
  }

  private _matchScopeOnPath(
    scope: string,
    eventPath: EventTarget[],
    pathSet: ReadonlySet<EventTarget>,
    context: MatchContext,
  ): HotkeyRegistration | null {
    const bucket = this._index.getBucket(scope);
    if (!bucket || (bucket.targets.size === 0 && bucket.callbackTargets.size === 0)) return null;

    const callbackByElement =
      bucket.callbackTargets.size > 0 ? this._resolveCallbackTargets(bucket.callbackTargets, pathSet, context) : null;

    for (const node of eventPath) {
      const staticRegs = this._index.getTargetRegistrations(bucket, node);
      const callbackRegs = callbackByElement?.get(node);
      if (!staticRegs && !callbackRegs) continue;

      const registrations =
        staticRegs && callbackRegs ? [...staticRegs, ...callbackRegs] : (staticRegs ?? callbackRegs)!;
      const matched = findMatchInScope(registrations, context);
      if (matched) return matched;
    }
    return null;
  }

  /** Resolves callback targets for one scope into an element-indexed map, recording off-path skips. */
  private _resolveCallbackTargets(
    callbackTargets: ReadonlyMap<HotkeyRegistration, () => Element | null>,
    pathSet: ReadonlySet<EventTarget>,
    { event, skipInfo, eligible }: MatchContext,
  ): Map<EventTarget, HotkeyRegistration[]> | null {
    let byElement: Map<EventTarget, HotkeyRegistration[]> | null = null;
    for (const [reg, resolveTarget] of callbackTargets) {
      if (!eligible(reg) || !matchesKeyboardEvent(event, reg.parsedHotkey)) continue;
      let resolved: Element | null;
      try {
        resolved = resolveTarget();
        if (resolved && !(resolved instanceof Element)) {
          observeRejection(resolved, "target", LOG_COMPONENT);
          continue;
        }
      } catch (error) {
        Log.warning(`target callback threw for "${reg.normalizedHotkey}": ${error}`, undefined, LOG_COMPONENT);
        continue;
      }

      if (!eligible(reg)) continue;
      if (!resolved || !pathSet.has(resolved)) {
        if (resolved?.isConnected && skipInfo) {
          recordSkip(skipInfo, UnhandledReason.TargetMismatch, reg);
        }
        continue;
      }

      byElement ??= new Map();
      const list = byElement.get(resolved);
      if (list) {
        list.push(reg);
      } else {
        byElement.set(resolved, [reg]);
      }
    }
    return byElement;
  }

  private _recordOffPathSkips(
    pathSet: ReadonlySet<EventTarget>,
    scopes: string[],
    { event, skipInfo, eligible }: MatchContext,
  ): void {
    for (const scope of scopes) {
      const bucket = this._index.getBucket(scope);
      if (!bucket) continue;

      for (const [targetNode, regs] of bucket.targets) {
        if (pathSet.has(targetNode)) continue;
        if (targetNode instanceof Element && !targetNode.isConnected) continue;

        for (const reg of regs) {
          if (eligible(reg) && matchesKeyboardEvent(event, reg.parsedHotkey)) {
            recordSkip(skipInfo, UnhandledReason.TargetMismatch, reg);
          }
        }
      }
    }
  }
}
