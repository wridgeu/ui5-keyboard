import Log from "sap/base/Log";
import { GLOBAL_SCOPE, UnhandledReason } from "../library";
import { findMatchInScope, type FindMatchOptions } from "./dispatch-core";
import { matchesKeyboardEvent } from "./match";
import { recordSkip, type SkipInfo } from "./skip-reason";
import type RegistrationStore from "./registration-store";
import type FocusFallbackTracker from "./FocusFallbackTracker";
import type { HotkeyRegistration } from "./types";
import type { HotkeyRegistrationInfo } from "../types";

// Internal collaborators log under the public HotkeyManager component.
const LOG_COMPONENT = "ui5.hotkeys.HotkeyManager";

/** The per-event half of `findMatchInScope`'s options; each pass supplies its own registrations. */
type MatchOptions = Omit<FindMatchOptions, "registrations">;

/**
 * The keydown matching engine. Finds the single winning registration for an
 * event (target-scoped innermost-first, then untargeted), records skip reasons
 * for the unhandled-callback, and leaves execution
 * (preventDefault/stopPropagation/callback) to the manager.
 *
 * Reads the shared registration store; resolves the event path through
 * the focus-fallback tracker; maps registrations to public info via the
 * injected callback (the manager owns that conversion).
 */
export default class HotkeyMatcher {
  constructor(
    private readonly _index: RegistrationStore,
    private readonly _focusFallback: FocusFallbackTracker,
    private readonly _toRegistrationInfo: (reg: HotkeyRegistration) => HotkeyRegistrationInfo,
  ) {}

  /**
   * Match target-scoped registrations via composedPath(), innermost-first.
   *
   * Scope-first ordering: active scope targets checked before global scope targets.
   * The innermost matching target wins - once a match is found, return immediately.
   *
   * Returns the single matched registration, or null.
   */
  matchTargeted(
    event: KeyboardEvent,
    activeScope: string,
    isInput: boolean,
    popupOpen: boolean,
    skipInfo: SkipInfo | null | undefined,
  ): HotkeyRegistration | null {
    const eventPath = this._getEventPath(event);
    const pathSet = new Set(eventPath);
    const scopesToCheck = activeScope !== GLOBAL_SCOPE ? [activeScope, GLOBAL_SCOPE] : [GLOBAL_SCOPE];
    const matchOpts: MatchOptions = {
      event,
      isInput,
      popupOpen,
      skipInfo,
      toRegistrationInfo: this._toRegistrationInfo,
      logComponent: LOG_COMPONENT,
    };

    for (const scope of scopesToCheck) {
      const matched = this._matchScopeOnPath(scope, eventPath, pathSet, matchOpts);
      if (matched) return matched;
    }

    if (skipInfo) this._recordOffPathSkips(pathSet, scopesToCheck, event, skipInfo);
    return null;
  }

  /**
   * Match element and callback targets for a single scope along `eventPath`
   * innermost-first. Resolving callback targets per scope keeps both
   * scope-first (active before global) and innermost-wins ordering intact.
   */
  private _matchScopeOnPath(
    scope: string,
    eventPath: EventTarget[],
    pathSet: ReadonlySet<EventTarget>,
    matchOpts: MatchOptions,
  ): HotkeyRegistration | null {
    const bucket = this._index.getBucket(scope);
    if (!bucket || (bucket.targets.size === 0 && bucket.callbackTargets.size === 0)) return null;

    const callbackByElement =
      bucket.callbackTargets.size > 0
        ? this._resolveCallbackTargets(bucket.callbackTargets, pathSet, matchOpts.event, matchOpts.skipInfo)
        : null;

    for (const node of eventPath) {
      const staticRegs = this._index.getTargetRegistrations(bucket, node);
      const callbackRegs = callbackByElement?.get(node);
      if (!staticRegs && !callbackRegs) continue;

      const registrations = [...(staticRegs ?? []), ...(callbackRegs ?? [])];
      const matched = findMatchInScope({ ...matchOpts, registrations });
      if (matched) return matched;
    }
    return null;
  }

  /** Resolves callback targets for one scope into an element-indexed map, recording off-path skips. */
  private _resolveCallbackTargets(
    callbackTargets: ReadonlyMap<HotkeyRegistration, () => Element | null>,
    pathSet: ReadonlySet<EventTarget>,
    event: KeyboardEvent,
    skipInfo: SkipInfo | null | undefined,
  ): Map<EventTarget, HotkeyRegistration[]> | null {
    let byElement: Map<EventTarget, HotkeyRegistration[]> | null = null;
    for (const [reg, resolveTarget] of callbackTargets) {
      let resolved: Element | null;
      try {
        resolved = resolveTarget();
      } catch (error) {
        Log.warning(`target callback threw for "${reg.normalizedHotkey}": ${error}`, undefined, LOG_COMPONENT);
        continue;
      }

      if (!resolved || !pathSet.has(resolved)) {
        if (resolved && resolved.isConnected && skipInfo && matchesKeyboardEvent(event, reg.parsedHotkey)) {
          recordSkip(skipInfo, UnhandledReason.TargetMismatch, reg, this._toRegistrationInfo);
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

  /**
   * Skip-reason pass for off-path targets: records TargetMismatch for
   * registrations whose key combo matches but whose target is not in the path.
   */
  private _recordOffPathSkips(
    pathSet: ReadonlySet<EventTarget>,
    scopes: string[],
    event: KeyboardEvent,
    skipInfo: SkipInfo,
  ): void {
    for (const scope of scopes) {
      const bucket = this._index.getBucket(scope);
      if (!bucket) continue;

      for (const [targetNode, regs] of bucket.targets) {
        if (pathSet.has(targetNode)) continue; // Already checked in main pass
        if (targetNode instanceof Element && !targetNode.isConnected) continue; // Skip detached DOM refs

        for (const reg of regs) {
          if (matchesKeyboardEvent(event, reg.parsedHotkey)) {
            recordSkip(skipInfo, UnhandledReason.TargetMismatch, reg, this._toRegistrationInfo);
          }
        }
      }
    }
  }

  /**
   * Match untargeted registrations (two-pass: active scope → global).
   */
  matchUntargeted(
    event: KeyboardEvent,
    activeScope: string,
    isInput: boolean,
    popupOpen: boolean,
    skipInfo: SkipInfo | null | undefined,
  ): HotkeyRegistration | null {
    const matchOpts = {
      event,
      isInput,
      popupOpen,
      toRegistrationInfo: this._toRegistrationInfo,
      logComponent: LOG_COMPONENT,
    };

    const activeScopeMatch = findMatchInScope({
      ...matchOpts,
      registrations: this._index.getUntargetedRegistrations(activeScope),
      skipInfo,
    });
    if (activeScopeMatch) return activeScopeMatch;

    if (activeScope !== GLOBAL_SCOPE) {
      return findMatchInScope({
        ...matchOpts,
        registrations: this._index.getUntargetedRegistrations(GLOBAL_SCOPE),
        skipInfo,
      });
    }

    return null;
  }

  /**
   * The event's composed path, augmented with focus ancestry by the focus-fallback tracker.
   */
  private _getEventPath(event: KeyboardEvent): EventTarget[] {
    const resolvedPath = event.composedPath();
    this._focusFallback.augmentPath(event, resolvedPath);
    return resolvedPath;
  }
}
