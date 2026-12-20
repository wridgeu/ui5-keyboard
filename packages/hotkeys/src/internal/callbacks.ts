import Log from "sap/base/Log";

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    (typeof value === "object" || typeof value === "function") &&
    typeof (value as PromiseLike<unknown>).then === "function"
  );
}

// Browser cancellation is synchronous. Observe returned promises without
// keeping the originating event, registration or component until settlement.
export function observeRejection(result: unknown, label: string, component: string): void {
  if (!isThenable(result)) return;
  void Promise.resolve(result).catch((error: unknown) => {
    Log.error(`${label} rejected`, error instanceof Error ? error : String(error), component);
  });
}

export function invokeCallback(callback: () => unknown, label: string, component: string): void {
  try {
    observeRejection(callback(), label, component);
  } catch (error) {
    Log.error(`${label} threw`, error instanceof Error ? error : String(error), component);
  }
}
