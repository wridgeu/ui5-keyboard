import Log from "sap/base/Log";
import { ConflictBehavior } from "../library";
import type { HotkeyRegistrationInfo, UpdatableHotkeyOptions } from "../types";
import { observeRejection } from "./callbacks";
import { formatParsed } from "./parse";
import type {
  CommonResolvedOptions,
  HotkeyRegistration,
  ResolvedHotkeyOptions,
  ResolvedSequenceOptions,
  SequenceRegistration,
} from "./types";

const COMMON_DEFAULTS: Omit<CommonResolvedOptions, "scope"> = {
  enabled: true,
  preventDefault: true,
  stopPropagation: true,
  ignoreInputs: "auto",
  description: "",
  suppressInPopups: true,
};

export const CHORD_DEFAULTS: Omit<ResolvedHotkeyOptions, "scope" | "conflictBehavior" | "target"> = {
  ...COMMON_DEFAULTS,
  ignoreRepeat: true,
};

export const SEQUENCE_DEFAULTS: Omit<ResolvedSequenceOptions, "scope" | "timeout"> = {
  ...COMMON_DEFAULTS,
  onPending: null,
};

function applyCommonOptions(target: CommonResolvedOptions, changes: Partial<CommonResolvedOptions>): void {
  if (changes.enabled !== undefined) target.enabled = changes.enabled;
  if (changes.preventDefault !== undefined) target.preventDefault = changes.preventDefault;
  if (changes.stopPropagation !== undefined) target.stopPropagation = changes.stopPropagation;
  if (changes.ignoreInputs !== undefined) target.ignoreInputs = changes.ignoreInputs;
  if (changes.description !== undefined) target.description = changes.description;
  if (changes.suppressInPopups !== undefined) target.suppressInPopups = changes.suppressInPopups;
}

export function applyChordOptions(
  target: ResolvedHotkeyOptions,
  changes: Partial<Omit<ResolvedHotkeyOptions, "scope" | "conflictBehavior" | "target">>,
): void {
  applyCommonOptions(target, changes);
  if (changes.ignoreRepeat !== undefined) target.ignoreRepeat = changes.ignoreRepeat;
}

export function applySequenceOptions(
  target: ResolvedSequenceOptions,
  changes: Partial<Omit<ResolvedSequenceOptions, "scope" | "timeout">>,
): void {
  applyCommonOptions(target, changes);
  if (changes.onPending !== undefined) target.onPending = changes.onPending;
}

export function assertImmutableSetOptions(changes: Partial<UpdatableHotkeyOptions>): void {
  for (const key of ["overrideNative", "scope", "conflictBehavior"]) {
    if (key in changes) throw new Error(`Cannot change ${key} via setOptions - unregister and re-register instead`);
  }
}

/**
 * Resolves a registration's `enabled` option to a concrete boolean.
 * A predicate that throws counts as disabled and logs a warning.
 */
export function resolveEnabled(enabled: boolean | (() => boolean), label: string, logComponent: string): boolean {
  try {
    const result = typeof enabled === "function" ? enabled() : enabled;
    if (typeof result === "boolean") return result;
    // A JavaScript caller can accidentally supply an async predicate.
    observeRejection(result, `enabled() for ${label}`, logComponent);
    return false;
  } catch (error) {
    Log.warning(`enabled() threw for ${label}`, error instanceof Error ? error : String(error), logComponent);
    return false;
  }
}

export function isChordEnabled(reg: HotkeyRegistration): boolean {
  return resolveEnabled(reg.options.enabled, `"${reg.normalizedHotkey}"`, "ui5.hotkeys.HotkeyManager");
}

// Diagnostics must reuse the dispatch result. An enabled predicate can have side effects.
export function toRegistrationInfo(
  reg: HotkeyRegistration | SequenceRegistration,
  knownEnabled?: boolean,
): HotkeyRegistrationInfo {
  const base = {
    id: reg.id,
    scope: reg.options.scope,
    description: reg.options.description,
    preventDefault: reg.options.preventDefault,
    stopPropagation: reg.options.stopPropagation,
    ignoreInputs: reg.options.ignoreInputs,
    suppressInPopups: reg.options.suppressInPopups,
  };
  if ("sequence" in reg) {
    return {
      ...base,
      overrideNative: false,
      hotkey: reg.sequence.join(" "),
      normalizedHotkey: reg.parsedSteps.map(formatParsed).join(" "),
      enabled:
        knownEnabled ?? resolveEnabled(reg.options.enabled, `sequence "${reg.hotkey}"`, "ui5.hotkeys.SequenceManager"),
      ignoreRepeat: true,
      conflictBehavior: ConflictBehavior.Warn,
      hasTarget: false,
      sequence: [...reg.sequence],
      timeout: reg.options.timeout,
    };
  }
  return {
    ...base,
    overrideNative: reg.overrideNative,
    hotkey: reg.hotkey,
    normalizedHotkey: reg.normalizedHotkey,
    enabled: knownEnabled ?? isChordEnabled(reg),
    ignoreRepeat: reg.options.ignoreRepeat,
    conflictBehavior: reg.options.conflictBehavior,
    hasTarget: reg.options.target !== null,
    sequence: null,
    timeout: null,
  };
}
