export type MoveShortcutLabels = {
  previous: string | null;
  next: string;
};
export type KeyboardLayoutApi = {
  addEventListener?: EventTarget["addEventListener"];
  removeEventListener?: EventTarget["removeEventListener"];
  getLayoutMap?: () => Promise<ReadonlyMap<string, string>>;
};
const DEFAULT_LABELS: MoveShortcutLabels = { previous: null, next: "X" };

export function moveShortcutLabel(key: string | undefined) {
  return key && Array.from(key).length === 1 && key.trim()
    ? key.toUpperCase()
    : null;
}

export function createMoveShortcutLabelStore(
  getEnvironment: () => {
    keyboard?: KeyboardLayoutApi;
    document: EventTarget;
    window: EventTarget;
  },
) {
  let labels = DEFAULT_LABELS;
  const listeners = new Set<() => void>();
  let stopListening: (() => void) | null = null;
  const updateLabels = (next: MoveShortcutLabels) => {
    if (next.previous === labels.previous && next.next === labels.next) return;
    labels = next;
    for (const listener of listeners) listener();
  };
  const startListening = () => {
    const { keyboard, document, window } = getEnvironment();
    let disposed = false;
    let requestId = 0;
    const readLayout = async () => {
      if (typeof keyboard?.getLayoutMap !== "function") return;
      const currentRequest = ++requestId;
      try {
        const map = await keyboard.getLayoutMap();
        if (!disposed && currentRequest === requestId)
          updateLabels({
            previous: moveShortcutLabel(map.get("KeyZ")),
            next: moveShortcutLabel(map.get("KeyX")) ?? "X",
          });
      } catch {
        // Restricted browsers can still learn labels from key events.
      }
    };
    const observeKey = (input: Event) => {
      const event = input as KeyboardEvent;
      if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey)
        return;
      const label = moveShortcutLabel(event.key);
      if (!label) return;
      if (event.code === "KeyZ") updateLabels({ ...labels, previous: label });
      if (event.code === "KeyX") updateLabels({ ...labels, next: label });
    };
    document.addEventListener("keydown", observeKey, true);
    // Some Chromium versions expose getLayoutMap without EventTarget methods.
    const hasLayoutEvents =
      typeof keyboard?.addEventListener === "function" &&
      typeof keyboard?.removeEventListener === "function";
    if (hasLayoutEvents)
      keyboard?.addEventListener?.("layoutchange", readLayout);
    window.addEventListener("focus", readLayout);
    void readLayout();
    return () => {
      disposed = true;
      document.removeEventListener("keydown", observeKey, true);
      if (hasLayoutEvents)
        keyboard?.removeEventListener?.("layoutchange", readLayout);
      window.removeEventListener("focus", readLayout);
    };
  };
  return {
    getSnapshot: () => labels,
    getServerSnapshot: () => DEFAULT_LABELS,
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (listeners.size === 1) stopListening = startListening();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stopListening?.();
          stopListening = null;
        }
      };
    },
  };
}
