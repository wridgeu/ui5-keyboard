import Log from "sap/base/Log";
import { getEventTarget } from "./dom";

const LOG_COMPONENT = "ui5.hotkeys.FocusFallbackTracker";
const FOCUS_PATH_FALLBACK_TTL_MS = 1200;

interface FocusSample {
  element: WeakRef<Element>;
  time: number;
}

/** Preserve target matching when UI5 temporarily moves focus to a UIArea or the body. */
export default class FocusFallbackTracker {
  private _focus?: FocusSample;
  private _blur?: FocusSample & { consumed: boolean };
  private readonly _genericRootIds = new Set<string>();

  constructor(signal: AbortSignal, acceptsFocus: (event: FocusEvent) => boolean) {
    const track = (event: FocusEvent) => {
      if (!acceptsFocus(event)) return;
      const target = getEventTarget(event);
      if (!(target instanceof Element) || this._isGenericRoot(target)) return;
      const sample = { element: new WeakRef(target), time: performance.now() };
      if (event.type === "focusin") this._focus = sample;
      else this._blur = { ...sample, consumed: false };
    };
    document.addEventListener("focusin", track, { capture: true, signal });
    document.addEventListener("focusout", track, { capture: true, signal });
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (this._isGenericRoot(getEventTarget(event))) this.reset();
      },
      { capture: true, signal },
    );
  }

  reset(): void {
    this._focus = undefined;
    this._blur = undefined;
  }

  resolvePath(event: KeyboardEvent): EventTarget[] {
    const path = event.composedPath();
    const origin = path[0] ?? event.target;
    // A key dispatched on document or window can omit the focused control.
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    if (active?.isConnected && !path.includes(active)) this._includeAncestors(path, active);

    if (event.key === "Escape" && this._isGenericRoot(origin)) this._includePreviousFocus(path);
    return path;
  }

  private _includePreviousFocus(path: EventTarget[]): void {
    const focused = this._focus?.element.deref();
    if (!this._focus || !focused?.isConnected || path.includes(focused)) return;

    // A related blur permits one Escape even after a long editing session.
    const now = performance.now();
    const blur = this._blur;
    const blurred = blur?.element.deref();
    if (
      blur &&
      blurred &&
      now - blur.time <= FOCUS_PATH_FALLBACK_TTL_MS &&
      (blurred.contains(focused) || focused.contains(blurred))
    ) {
      if (blur.consumed) return;
      blur.consumed = true;
    } else if (now - this._focus.time > FOCUS_PATH_FALLBACK_TTL_MS) {
      return;
    }

    this._includeAncestors(path, focused);
  }

  addGenericRootId(id: string): void {
    const trimmed = this._validateId(id, "addGenericRootId");
    if (trimmed) this._genericRootIds.add(trimmed);
  }

  removeGenericRootId(id: string): void {
    const trimmed = this._validateId(id, "removeGenericRootId");
    if (trimmed) this._genericRootIds.delete(trimmed);
  }

  private _validateId(id: string, method: string): string | null {
    const trimmed = id?.trim();
    if (trimmed) return trimmed;
    Log.warning(`${method}: ignoring empty or whitespace-only id`, undefined, LOG_COMPONENT);
    return null;
  }

  private _isGenericRoot(node: EventTarget | null): boolean {
    if (!node || node === document || node === window) return true;
    return (
      node instanceof Element &&
      (node === document.documentElement ||
        node === document.body ||
        node.hasAttribute("data-sap-ui-area") ||
        this._genericRootIds.has(node.id))
    );
  }

  /** Insert missing ancestors before the root, retaining innermost-first ordering across shadow boundaries. */
  private _includeAncestors(path: EventTarget[], element: Element): void {
    const missing: EventTarget[] = [];
    for (let node: Node | null = element; node; node = node instanceof ShadowRoot ? node.host : node.parentNode) {
      if (!path.includes(node)) missing.push(node);
    }
    if (!path.includes(window)) missing.push(window);
    const root = path.findIndex((entry) => this._isGenericRoot(entry));
    path.splice(root < 0 ? path.length : root, 0, ...missing);
  }
}
