/** Editors and overlay panels own their keyboard input before the board does. */
export function gameShortcutsBlocked(target: EventTarget | null, key?: string) {
  return (
    (target instanceof Element &&
      (target.closest("input, textarea, select, [contenteditable]") !== null ||
        (target instanceof HTMLElement && target.isContentEditable))) ||
    document.querySelector(
      '[role="dialog"], [aria-modal="true"], [data-game-shortcuts-blocked]',
    ) !== null ||
    (key === "Escape" &&
      document.querySelector("[data-game-escape-blocked]") !== null)
  );
}

/** Keep ordinary wheel/pinch zoom intact; only unmodified Alt+wheel is navigation. */
export function isMoveWheel(
  event: Pick<WheelEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">,
) {
  return event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

export function createMoveWheelHandler(move: (direction: -1 | 1) => void) {
  let accumulated = 0;
  let lastEventAt = -Infinity;
  let lastMoveAt = -Infinity;
  return (event: WheelEvent) => {
    // Consume even boundary/zero-delta events so they cannot also zoom or scroll.
    event.preventDefault();
    const now = performance.now();
    const delta =
      event.deltaY *
      (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
    if (now - lastEventAt > 200 || Math.sign(delta) !== Math.sign(accumulated))
      accumulated = 0;
    lastEventAt = now;
    accumulated += delta;
    if (Math.abs(accumulated) < 40 || now - lastMoveAt < 140) return;
    move(accumulated < 0 ? -1 : 1);
    accumulated = 0;
    lastMoveAt = now;
  };
}

export function createBoardWheelHandler(
  move: (direction: -1 | 1) => void,
  zoom: (event: WheelEvent) => void,
  blocked: (target: EventTarget | null) => boolean = gameShortcutsBlocked,
) {
  const navigate = createMoveWheelHandler(move);
  return (event: WheelEvent) => {
    if (isMoveWheel(event)) {
      if (!blocked(event.target)) navigate(event);
    } else {
      zoom(event);
    }
  };
}

/** Adjacent bottom-row keys: Z/X (QWERTY), Y/X (QWERTZ), W/X (AZERTY). */
export function fullMoveShortcutDirection(
  event: Pick<KeyboardEvent, "key" | "code">,
): -1 | 1 | null {
  if (event.key === "PageUp") return -1;
  if (event.key === "PageDown") return 1;
  if (event.code === "KeyZ") return -1;
  if (event.code === "KeyX") return 1;
  // Some input devices do not provide a physical code.
  if (!event.code || event.code === "Unidentified") {
    if (["z", "y", "w"].includes(event.key)) return -1;
    if (event.key === "x") return 1;
  }
  return null;
}
