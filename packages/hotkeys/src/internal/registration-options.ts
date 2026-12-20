import type { HotkeyRegistrationInfo, UpdatableHotkeyOptions } from "../types";
import type { HotkeyRegistration, ResolvedHotkeyOptions, SequenceOptions, SequenceRegistration } from "./types";
import { resolveEnabled } from "./resolve-enabled";

const commonDefaults = {
  enabled: true,
  preventDefault: true,
  stopPropagation: true,
  ignoreInputs: "auto",
  description: "",
  suppressInPopups: true,
} as const;

// Keep the update lists exhaustive. Targets and timeouts need extra work
// when changed, so their registration handles update them separately.
export const CHORD_DEFAULTS: Omit<ResolvedHotkeyOptions, "scope" | "conflictBehavior" | "target"> = {
  ...commonDefaults,
  ignoreRepeat: true,
};

export const SEQUENCE_DEFAULTS: Pick<SequenceRegistration, Exclude<keyof SequenceOptions, "scope" | "timeout">> = {
  ...commonDefaults,
  onPending: null,
};

function createUpdater<T extends object>(defaults: T) {
  // SAFETY: both defaults objects are literals with only string keys.
  const keys = Object.keys(defaults) as (keyof T)[];
  return (target: T, changes: Partial<T>) => {
    for (const key of keys) {
      const value = changes[key];
      if (value !== undefined) target[key] = value;
    }
  };
}

export const applyChordOptions = createUpdater(CHORD_DEFAULTS);
export const applySequenceOptions = createUpdater(SEQUENCE_DEFAULTS);

export function assertImmutableSetOptions(changes: Partial<UpdatableHotkeyOptions>): void {
  for (const key of ["overrideNative", "scope", "conflictBehavior"]) {
    if (key in changes) throw new Error(`Cannot change ${key} via setOptions - unregister and re-register instead`);
  }
}

export function isChordEnabled(reg: HotkeyRegistration): boolean {
  return resolveEnabled(reg.options.enabled, `"${reg.normalizedHotkey}"`, "ui5.hotkeys.HotkeyManager");
}

// Diagnostics must reuse the dispatch result. An enabled predicate can have side effects.
export function toRegistrationInfo(reg: HotkeyRegistration, knownEnabled?: boolean): HotkeyRegistrationInfo {
  const opts = reg.options;
  const enabled = knownEnabled ?? isChordEnabled(reg);
  return {
    id: reg.id,
    overrideNative: reg.overrideNative,
    hotkey: reg.hotkey,
    normalizedHotkey: reg.normalizedHotkey,
    scope: opts.scope,
    description: opts.description,
    enabled,
    preventDefault: opts.preventDefault,
    stopPropagation: opts.stopPropagation,
    ignoreInputs: opts.ignoreInputs,
    ignoreRepeat: opts.ignoreRepeat,
    suppressInPopups: opts.suppressInPopups,
    conflictBehavior: opts.conflictBehavior,
    hasTarget: opts.target !== null,
    sequence: null,
    timeout: null,
  };
}
