import Log from "sap/base/Log";
import { observeRejection } from "./callbacks";

/**
 * Resolves a registration's `enabled` option to a concrete boolean.
 *
 * `enabled` may be a static boolean or a predicate evaluated on every check
 * (`enabled: () => model.getProperty("/canSave")`). A predicate that throws
 * counts as disabled and logs a warning on each evaluation. `label` names the
 * registration in that log; `logComponent` is the caller's.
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
