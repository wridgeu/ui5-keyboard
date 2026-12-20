import Log from "sap/base/Log";
import { GLOBAL_SCOPE, UnhandledReason } from "../library";
import { findMatchInScope, type MatchContext } from "./dispatch-core";
import { observeRejection } from "./callbacks";
import { matchesKeyboardEvent } from "./match";
import { recordSkip } from "./skip-reason";
import type RegistrationStore from "./registration-store";
import type { HotkeyRegistration } from "./types";

const LOG_COMPONENT = "ui5.hotkeys.HotkeyManager";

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

      const registrations = [...(staticRegs ?? []), ...(callbackRegs ?? [])];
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
