import Log from "sap/base/Log";
import { invokeCallback } from "./callbacks";
import { createRegistrationHandle, deactivate } from "./registration-handle";
import { applySequenceOptions, SEQUENCE_DEFAULTS } from "./registration-options";
import type { KeyContext } from "./dispatch-core";
import { resolveIgnoreInputs } from "./dom";
import { getCandidateKeys, matchesKeyboardEvent } from "./match";
import { formatParsed, parseHotkey } from "./parse";
import { resolveScopeOrGlobal } from "./scope";
import { resolveEnabled } from "./resolve-enabled";
import { ConflictBehavior, GLOBAL_SCOPE } from "../library";
import type { Platform } from "../library";
import type { HotkeyCallback, HotkeyRegistrationHandle, HotkeyRegistrationInfo } from "../types";
import type { SequenceOptions, SequenceRegistration } from "./types";

const LOG_COMPONENT = "ui5.hotkeys.SequenceManager";
const DEFAULT_TIMEOUT = 1000;

// Registration IDs are page-wide. Eligibility for a key press is local to the manager.
let idSeq = 0;

function assertValidTimeout(timeout: number): number {
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new Error(`Invalid sequence timeout "${String(timeout)}": must be a finite number > 0`);
  }
  return timeout;
}

interface SequencePress {
  context: KeyContext;
  revision: number;
  resets: number;
  now: number;
  enabled?: Map<SequenceRegistration, boolean>;
}

/**
 * Tracks in-progress match state for a registration. `deadline` is the
 * monotonic time at which the next step expires. The timer only clears
 * the match for observers between presses.
 */
interface ActiveMatch {
  registration: SequenceRegistration;
  stepIndex: number;
  deadline: number;
  timerId: ReturnType<typeof setTimeout> | undefined;
}

/** Ignore registrations removed or changed during this press. */
function canStillFire(reg: SequenceRegistration, press: SequencePress): boolean {
  return reg.active && reg.enabled !== false && reg.revision <= press.revision;
}

/** Multi-step bindings share the owning manager's event context, scopes and listener lifetime. */
export default class SequenceManager {
  private _revision = 0;
  private _registrations: Map<string, SequenceRegistration> = new Map();
  private _scopeKeyIndex: Map<string, Map<string, Set<SequenceRegistration>>> = new Map();
  private _activeMatches: ActiveMatch[] = [];
  /** Bumped by `reset` (and so `destroy`), so a press can tell its pending state was discarded under it. */
  private _resets = 0;
  constructor(private readonly _platform: Platform) {}

  get revision(): number {
    return this._revision;
  }

  /**
   * Register a key sequence.
   *
   * @param hotkey - The hotkey string as provided by the caller (e.g., "G E").
   * @param sequence - Array of hotkey strings forming the sequence (e.g., ["G", "E"]).
   * @param callback - Function to invoke when the full sequence is matched.
   * @param options - Optional configuration.
   */
  registerSequence(
    hotkey: string,
    sequence: string[],
    callback: HotkeyCallback,
    options?: SequenceOptions,
  ): HotkeyRegistrationHandle {
    const id = `seq_${++idSeq}`;
    const revision = ++this._revision;
    const parsedSteps = sequence.map((s, i) => {
      try {
        return parseHotkey(s, this._platform);
      } catch (e) {
        throw new Error(
          `Invalid sequence step ${i} ("${s}") in [${sequence.join(", ")}]: ${e instanceof Error ? e.message : String(e)}`,
          { cause: e },
        );
      }
    });

    const timeout = assertValidTimeout(options?.timeout ?? DEFAULT_TIMEOUT);
    const scope = resolveScopeOrGlobal(options?.scope);
    const sequenceCopy = [...sequence];

    const registration: SequenceRegistration = {
      id,
      revision,
      active: true,
      hotkey,
      sequence: sequenceCopy,
      parsedSteps,
      callback,
      timeout,
      scope,
      ...SEQUENCE_DEFAULTS,
    };
    if (options) applySequenceOptions(registration, options);

    this._registrations.set(id, registration);
    this._indexRegistration(registration);

    Log.debug(
      `Registered sequence [${sequence.join(", ")}] (id: ${id}, scope: ${registration.scope})`,
      undefined,
      LOG_COMPONENT,
    );

    return createRegistrationHandle(registration, {
      unregister: () => {
        deactivate(registration);
        this._deindexRegistration(registration);
        this._registrations.delete(id);
        this._dropMatches(registration);
        Log.debug(`Unregistered sequence (id: ${id})`, undefined, LOG_COMPONENT);
      },
      setOptions: (newOptions) => {
        if (newOptions.timeout !== undefined) registration.timeout = assertValidTimeout(newOptions.timeout);
        applySequenceOptions(registration, newOptions);
        registration.revision = ++this._revision;
        // Otherwise re-enabling before the next keydown would resume the old progress.
        if (newOptions.enabled === false) this._dropMatches(registration);
      },
    });
  }

  getRegistrations(scope?: string): ReadonlyArray<HotkeyRegistrationInfo> {
    const registrations = Array.from(this._registrations.values());
    return (scope === undefined ? registrations : registrations.filter((reg) => reg.scope === scope)).map((reg) =>
      this._toRegistrationInfo(reg),
    );
  }

  /**
   * Convert an internal registration to the public flat info shape. The
   * hotkey-only fields hold the fixed values a sequence always has: repeats
   * ignored, the default conflict behavior, no element target.
   */
  private _toRegistrationInfo(reg: SequenceRegistration): HotkeyRegistrationInfo {
    const hotkey = reg.sequence.join(" ");
    const normalizedHotkey = reg.parsedSteps.map(formatParsed).join(" ");
    return {
      id: reg.id,
      overrideNative: false,
      hotkey,
      normalizedHotkey,
      scope: reg.scope,
      description: reg.description,
      enabled: this._isRegistrationEnabled(reg),
      preventDefault: reg.preventDefault,
      stopPropagation: reg.stopPropagation,
      ignoreInputs: reg.ignoreInputs,
      ignoreRepeat: true,
      suppressInPopups: reg.suppressInPopups,
      conflictBehavior: ConflictBehavior.Warn,
      hasTarget: false,
      sequence: [...reg.sequence],
      timeout: reg.timeout,
    };
  }

  /** Drop every pending match and its timer. */
  reset(): void {
    this._resets++;
    for (const match of this._activeMatches) {
      clearTimeout(match.timerId);
    }
    this._activeMatches = [];
  }

  /** Drop the pending matches of one registration and their timers. */
  private _dropMatches(reg: SequenceRegistration): void {
    this._activeMatches = this._activeMatches.filter((m) => {
      if (m.registration !== reg) return true;
      clearTimeout(m.timerId);
      return false;
    });
  }

  destroy(): void {
    this.reset();
    for (const reg of this._registrations.values()) {
      deactivate(reg);
    }
    this._registrations.clear();
    this._scopeKeyIndex.clear();

    Log.info("SequenceManager destroyed", undefined, LOG_COMPONENT);
  }

  /**
   * Only registrations that existed at capture can participate. Commit
   * progress before callbacks, which can reset or destroy the manager.
   */
  processKeyEvent(context: KeyContext, revision: number): boolean {
    const { event, activeScope } = context;
    if (event.repeat) return false;

    const resets = this._resets;
    const now = performance.now();
    const press: SequencePress = { context, revision, resets, now };
    let consumed = false;

    const advanced: ActiveMatch[] = [];
    const completed: SequenceRegistration[] = [];

    for (const match of this._activeMatches) {
      if (this._resets !== resets) return false;
      clearTimeout(match.timerId);
      const reg = match.registration;
      if (now >= match.deadline || !this._stepMatches(reg, match.stepIndex, press)) continue;
      consumed = true;
      if (match.stepIndex + 1 >= reg.parsedSteps.length) {
        completed.push(reg);
      } else {
        advanced.push(this._createMatch(reg, match.stepIndex + 1, now));
      }
    }
    if (this._resets !== resets) return false;

    let fullMatch: SequenceRegistration | null = null;
    for (const reg of completed) {
      // An active-scope registration beats a global one.
      if (canStillFire(reg, press) && (!fullMatch || (fullMatch.scope !== activeScope && reg.scope === activeScope))) {
        fullMatch = reg;
      }
    }

    if (fullMatch) {
      this._activeMatches = [];
      this._fireSequence(fullMatch, event);
      return true;
    }

    // Active scope first, so scoped sequences report progress before global ones.
    const started = this._startMatchesForScope(activeScope, press);
    if (activeScope !== GLOBAL_SCOPE && this._resets === resets) {
      started.push(...this._startMatchesForScope(GLOBAL_SCOPE, press));
    }
    if (this._resets !== resets) return false;

    const pending = this._commitPending(press, advanced, started);
    return consumed || pending;
  }

  /** Install every live match before callbacks can reset or destroy their owner. */
  private _commitPending(press: SequencePress, advanced: ActiveMatch[], started: ActiveMatch[]): boolean {
    const committed = [...advanced, ...started].filter((m) => canStillFire(m.registration, press));
    for (const match of committed) {
      match.timerId = setTimeout(() => {
        this._activeMatches = this._activeMatches.filter((m) => m !== match);
      }, match.deadline - press.now);
    }
    this._activeMatches = committed;

    for (const match of [...started, ...advanced]) {
      if (canStillFire(match.registration, press)) this._firePendingCallback(match);
    }

    return committed.length > 0;
  }

  /** A match waiting for `stepIndex`, expiring `timeout` after `now`. Its timer is armed on commit. */
  private _createMatch(registration: SequenceRegistration, stepIndex: number, now: number): ActiveMatch {
    return { registration, stepIndex, deadline: now + registration.timeout, timerId: undefined };
  }

  private _stepMatches(reg: SequenceRegistration, index: number, press: SequencePress): boolean {
    if (!canStillFire(reg, press)) return false;
    const { activeScope, popupOpen, isInput, event } = press.context;
    if (reg.scope !== activeScope && reg.scope !== GLOBAL_SCOPE) return false;
    if (reg.suppressInPopups && popupOpen) return false;
    const step = reg.parsedSteps[index]!;
    if (isInput && resolveIgnoreInputs(reg.ignoreInputs, step)) return false;
    return matchesKeyboardEvent(event, step) && this._enabledForPress(reg, press);
  }

  /** Overlapping prefixes can advance and start the same sequence on one press. */
  private _enabledForPress(reg: SequenceRegistration, press: SequencePress): boolean {
    if (typeof reg.enabled === "boolean") return reg.enabled;
    const results = (press.enabled ??= new Map());
    let enabled = results.get(reg);
    if (enabled === undefined) {
      enabled = this._isRegistrationEnabled(reg);
      results.set(reg, enabled);
    }
    return enabled && this._resets === press.resets && canStillFire(reg, press);
  }

  /** Runs a completed sequence's callback, honoring its preventDefault/stopPropagation options. */
  private _fireSequence(reg: SequenceRegistration, event: KeyboardEvent): void {
    if (reg.preventDefault) event.preventDefault();
    if (reg.stopPropagation) event.stopPropagation();
    const lastStep = reg.parsedSteps.at(-1)!;
    invokeCallback(
      () =>
        reg.callback(event, {
          hotkey: reg.sequence.join(" "),
          parsedHotkey: { ...lastStep, modifiers: [...lastStep.modifiers] },
          scope: reg.scope,
        }),
      `Sequence callback for "${reg.hotkey}"`,
      LOG_COMPONENT,
    );
  }

  private _isRegistrationEnabled(reg: SequenceRegistration): boolean {
    return resolveEnabled(reg.enabled, `[${reg.sequence.join(", ")}]`, LOG_COMPONENT);
  }

  private _indexRegistration(reg: SequenceRegistration): void {
    // parseSequenceSteps only routes strings with >= 2 steps here.
    const firstKey = reg.parsedSteps[0]!.key;
    let keyMap = this._scopeKeyIndex.get(reg.scope);
    if (!keyMap) {
      keyMap = new Map();
      this._scopeKeyIndex.set(reg.scope, keyMap);
    }
    let regSet = keyMap.get(firstKey);
    if (!regSet) {
      regSet = new Set();
      keyMap.set(firstKey, regSet);
    }
    regSet.add(reg);
  }

  private _deindexRegistration(reg: SequenceRegistration): void {
    const firstKey = reg.parsedSteps[0]!.key;
    const keyMap = this._scopeKeyIndex.get(reg.scope);
    if (!keyMap) return;
    const regSet = keyMap.get(firstKey);
    if (!regSet) return;
    regSet.delete(reg);
    if (regSet.size === 0) {
      keyMap.delete(firstKey);
      if (keyMap.size === 0) {
        this._scopeKeyIndex.delete(reg.scope);
      }
    }
  }

  private _startMatchesForScope(scope: string, press: SequencePress): ActiveMatch[] {
    const started: ActiveMatch[] = [];
    const keyMap = this._scopeKeyIndex.get(scope);
    if (!keyMap) return started;

    for (const candidateKey of getCandidateKeys(press.context.event)) {
      const regSet = keyMap.get(candidateKey);
      if (!regSet) continue;

      for (const reg of regSet) {
        if (this._resets !== press.resets) return started;
        if (!this._stepMatches(reg, 0, press)) continue;
        started.push(this._createMatch(reg, 1, press.now));
      }
    }

    return started;
  }

  /**
   * Skips a match that an earlier callback of the same keydown discarded by
   * unregistering or disabling its registration, resetting, or destroying the
   * manager.
   */
  private _firePendingCallback(match: ActiveMatch): void {
    if (!this._activeMatches.includes(match)) return;
    const { registration: reg, stepIndex } = match;
    const callback = reg.onPending;
    if (!callback) return;

    invokeCallback(
      () =>
        callback({
          sequence: [...reg.sequence],
          completedSteps: stepIndex,
          totalSteps: reg.parsedSteps.length,
          nextKey: reg.sequence[stepIndex]!,
        }),
      `Pending callback for "${reg.hotkey}" at step ${stepIndex}`,
      LOG_COMPONENT,
    );
  }
}
