import type { HotkeyRegistrationHandle } from "../types";
import { assertImmutableSetOptions } from "./registration-options";
import type { HotkeyRegistration, SequenceRegistration } from "./types";

type Registration = HotkeyRegistration | SequenceRegistration;

// A registration belongs to at most one group. Removing it also drops the
// group's last reference to the handle, even on conflict replacement.
const groups = new WeakMap<HotkeyRegistrationHandle, Set<HotkeyRegistrationHandle>>();

export function trackRegistration(group: Set<HotkeyRegistrationHandle>, handle: HotkeyRegistrationHandle): void {
  group.add(handle);
  groups.set(handle, group);
}

export function deactivate(registration: Registration): void {
  registration.active = false;
  registration.releaseHandle?.();
  registration.releaseHandle = undefined;
}

/** Keep public metadata readable after removal without retaining callbacks, DOM targets or the manager. */
export function createRegistrationHandle(
  registration: Registration,
  actions: Pick<HotkeyRegistrationHandle, "unregister" | "setOptions">,
): HotkeyRegistrationHandle {
  const { id, hotkey } = registration;
  const sequence = "sequence" in registration ? registration.sequence : null;
  const { scope, description: initialDescription } = "options" in registration ? registration.options : registration;
  let description = initialDescription;
  let live: typeof actions | undefined = actions;
  const handle: HotkeyRegistrationHandle = {
    get id() {
      return id;
    },
    get hotkey() {
      return hotkey;
    },
    get scope() {
      return scope;
    },
    get description() {
      return description;
    },
    get sequence() {
      return sequence && [...sequence];
    },
    get isActive() {
      return live !== undefined;
    },
    unregister: () => live?.unregister(),
    setOptions: (changes) => {
      if (!live) throw new Error(`Cannot setOptions on unregistered ${sequence ? "sequence" : "handle"} (id: ${id})`);
      assertImmutableSetOptions(changes);
      live.setOptions(changes);
      if (changes.description !== undefined) description = changes.description;
    },
  };
  registration.releaseHandle = () => {
    live = undefined;
    groups.get(handle)?.delete(handle);
    groups.delete(handle);
  };
  return handle;
}
