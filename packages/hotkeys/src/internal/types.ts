import type { ConflictBehavior } from "../library";
import type { HotkeyCallback, HotkeyOptions, ParsedHotkey, SequencePendingCallback } from "../types";

/**
 * Internal representation of a fully resolved hotkey registration.
 * @internal Use {@link HotkeyRegistrationInfo} for public introspection.
 */
export interface HotkeyRegistration {
  /** Last registration or options update, for in-flight dispatch snapshots. */
  revision: number;
  /** Only explicitly opted-in chords may run before native event handling. */
  readonly overrideNative: boolean;
  /** Unique identifier. */
  id: string;
  /** Whether the registration is still active (set to `false` on unregister). */
  active: boolean;
  releaseHandle?: () => void;
  /** The original hotkey string as provided by the caller. */
  hotkey: string;
  /** The normalized hotkey string (canonical modifier order, resolved Mod). */
  normalizedHotkey: string;
  /** Parsed hotkey for efficient event matching. */
  parsedHotkey: ParsedHotkey;
  /** The callback to invoke when the hotkey matches. */
  callback: HotkeyCallback;
  /** Fully resolved options (no undefined values). */
  options: ResolvedHotkeyOptions;
}

export type ResolvedTarget = Exclude<HotkeyOptions["target"], undefined>;

/**
 * Shared resolved options common to both chord and sequence registrations.
 * @internal
 */
export interface CommonResolvedOptions {
  enabled: boolean | (() => boolean);
  preventDefault: boolean;
  stopPropagation: boolean;
  ignoreInputs: boolean | "auto";
  scope: string;
  description: string;
  suppressInPopups: boolean;
}

/**
 * Hotkey options with all defaults resolved - no optional fields.
 * @internal
 */
export interface ResolvedHotkeyOptions extends CommonResolvedOptions {
  ignoreRepeat: boolean;
  conflictBehavior: ConflictBehavior;
  target: ResolvedTarget;
}

/**
 * Sequence options with all defaults resolved - no optional fields.
 * @internal
 */
export interface ResolvedSequenceOptions extends CommonResolvedOptions {
  timeout: number;
  onPending: SequencePendingCallback | null;
}

/**
 * Internal representation of a fully resolved sequence registration.
 * @internal Use {@link HotkeyRegistrationInfo} (from `../types`) for public introspection.
 */
export interface SequenceRegistration {
  id: string;
  /** Last change within the owning sequence manager. */
  revision: number;
  /** Whether the registration is still active (set to `false` on unregister). */
  active: boolean;
  releaseHandle?: () => void;
  /** The original hotkey string as provided by the caller. */
  hotkey: string;
  sequence: string[];
  parsedSteps: ParsedHotkey[];
  callback: HotkeyCallback;
  options: ResolvedSequenceOptions;
}

/**
 * The hotkey options a sequence registration honours: every `HotkeyOptions`
 * field except those that only apply to a single-key hotkey. A sequence always
 * ignores key repeat, has no conflict handling and no element target.
 * @internal
 */
export type SequenceOptions = Omit<HotkeyOptions, "target" | "conflictBehavior" | "ignoreRepeat" | "overrideNative">;
