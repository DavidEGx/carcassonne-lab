import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBoardWheelHandler,
  fullMoveShortcutDirection,
  gameShortcutsBlocked,
} from "./gameShortcuts";

function wheel(overrides: Partial<WheelEvent> = {}) {
  return {
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    deltaY: 120,
    deltaMode: 0,
    target: null,
    preventDefault: vi.fn(),
    ...overrides,
  } as unknown as WheelEvent;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("board wheel shortcuts", () => {
  it("preserves ordinary zoom and Ctrl/pinch zoom without navigating", () => {
    const move = vi.fn();
    const zoom = vi.fn();
    const handler = createBoardWheelHandler(move, zoom, () => false);
    for (const event of [
      wheel(),
      wheel({ ctrlKey: true }),
      wheel({ altKey: true, ctrlKey: true }),
      wheel({ shiftKey: true }),
    ]) {
      handler(event);
      expect(zoom).toHaveBeenLastCalledWith(event);
    }
    expect(move).not.toHaveBeenCalled();
  });

  it("consumes Alt+wheel and moves in both directions without zooming", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const move = vi.fn();
    const zoom = vi.fn();
    const handler = createBoardWheelHandler(move, zoom, () => false);
    const next = wheel({ altKey: true });
    handler(next);
    expect(move).toHaveBeenLastCalledWith(1);
    expect(next.preventDefault).toHaveBeenCalledOnce();
    now = 200;
    handler(wheel({ altKey: true, deltaY: -120 }));
    expect(move).toHaveBeenLastCalledWith(-1);
    expect(zoom).not.toHaveBeenCalled();
  });

  it("accumulates small trackpad deltas and limits rapid wheel bursts", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const move = vi.fn();
    const handler = createBoardWheelHandler(move, vi.fn(), () => false);
    for (let i = 0; i < 3; i++) handler(wheel({ altKey: true, deltaY: 10 }));
    expect(move).not.toHaveBeenCalled();
    handler(wheel({ altKey: true, deltaY: 10 }));
    expect(move).toHaveBeenCalledOnce();
    now = 50;
    handler(wheel({ altKey: true }));
    expect(move).toHaveBeenCalledOnce();
    now = 150;
    handler(wheel({ altKey: true, deltaY: 3, deltaMode: 1 }));
    expect(move).toHaveBeenCalledTimes(2);
  });

  it("leaves overlays and editors in control of Alt+wheel", () => {
    const move = vi.fn();
    const zoom = vi.fn();
    const event = wheel({ altKey: true });
    createBoardWheelHandler(move, zoom, () => true)(event);
    expect(move).not.toHaveBeenCalled();
    expect(zoom).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe("keyboard input ownership", () => {
  it("allows navigation with About/Search/Events/BGA open while reserving Escape for closing the panel", () => {
    class Target {
      closest() {
        return null;
      }
    }
    vi.stubGlobal("Element", Target);
    vi.stubGlobal("HTMLElement", Target);
    vi.stubGlobal("document", {
      querySelector: (selector: string) =>
        selector === "[data-game-escape-blocked]" ? {} : null,
    });
    const target = new Target() as unknown as EventTarget;
    for (const key of ["y", "z", "x", "ArrowLeft", "Backspace", "Enter", " "]) {
      expect(gameShortcutsBlocked(target, key)).toBe(false);
    }
    expect(gameShortcutsBlocked(target)).toBe(false); // Alt+wheel remains available.
    expect(gameShortcutsBlocked(target, "Escape")).toBe(true);
  });
  it("keeps text fields/contenteditable and active dialogs/panels out of game shortcuts", () => {
    class Target {
      constructor(
        public editor: boolean,
        public isContentEditable = false,
      ) {}
      closest() {
        return this.editor ? this : null;
      }
    }
    vi.stubGlobal("Element", Target);
    vi.stubGlobal("HTMLElement", Target);
    const querySelector = vi.fn(() => null as unknown);
    vi.stubGlobal("document", { querySelector });
    expect(
      gameShortcutsBlocked(new Target(true) as unknown as EventTarget),
    ).toBe(true);
    expect(
      gameShortcutsBlocked(new Target(false, true) as unknown as EventTarget),
    ).toBe(true);
    expect(
      gameShortcutsBlocked(new Target(false) as unknown as EventTarget),
    ).toBe(false);
    querySelector.mockReturnValue({});
    expect(
      gameShortcutsBlocked(new Target(false) as unknown as EventTarget),
    ).toBe(true);
    expect(querySelector).toHaveBeenCalledWith(
      '[role="dialog"], [aria-modal="true"], [data-game-shortcuts-blocked]',
    );
  });
});

describe("full-move navigation on different keyboard layouts", () => {
  it.each([
    ["QWERTY", "z"],
    ["QWERTZ", "y"],
    ["AZERTY", "w"],
  ])("uses the adjacent physical keys on %s", (_layout, previousKey) => {
    expect(fullMoveShortcutDirection({ key: previousKey, code: "KeyZ" })).toBe(
      -1,
    );
    expect(fullMoveShortcutDirection({ key: "x", code: "KeyX" })).toBe(1);
  });
  it("does not treat the same letters in other physical positions as navigation", () => {
    for (const event of [
      { key: "y", code: "KeyY" }, // QWERTY Y is on the top row.
      { key: "z", code: "KeyY" }, // QWERTZ Z is on the top row.
      { key: "z", code: "KeyW" }, // AZERTY Z is on the top row.
      { key: "w", code: "KeyW" }, // QWERTY W is on the top row.
    ])
      expect(fullMoveShortcutDirection(event)).toBeNull();
  });
  it("preserves Page Up/Down and falls back to letters when codes are unavailable", () => {
    expect(fullMoveShortcutDirection({ key: "PageUp", code: "PageUp" })).toBe(
      -1,
    );
    expect(
      fullMoveShortcutDirection({ key: "PageDown", code: "PageDown" }),
    ).toBe(1);
    for (const code of ["", "Unidentified"]) {
      for (const key of ["z", "y", "w"])
        expect(fullMoveShortcutDirection({ key, code })).toBe(-1);
      expect(fullMoveShortcutDirection({ key: "x", code })).toBe(1);
      expect(fullMoveShortcutDirection({ key: "a", code })).toBeNull();
    }
  });
});
