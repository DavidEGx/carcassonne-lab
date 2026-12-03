import { describe, expect, it, vi } from "vitest";
import {
  createMoveShortcutLabelStore,
  type KeyboardLayoutApi,
} from "./moveShortcutLabels";

function environment(getLayoutMap?: KeyboardLayoutApi["getLayoutMap"]) {
  return {
    document: new EventTarget(),
    window: new EventTarget(),
    keyboard: getLayoutMap
      ? Object.assign(new EventTarget(), { getLayoutMap })
      : undefined,
  };
}
function press(target: EventTarget, code: string, key: string, extra = {}) {
  target.dispatchEvent(
    Object.assign(new Event("keydown"), { code, key, ...extra }),
  );
}
const settle = () => Promise.resolve();

describe("move shortcut labels", () => {
  it.each(["z", "y", "w"])(
    "shows only the active layout's %s/X labels",
    async (key) => {
      const env = environment(
        async () =>
          new Map([
            ["KeyZ", key],
            ["KeyX", "x"],
          ]),
      );
      const store = createMoveShortcutLabelStore(() => env);
      expect(store.getSnapshot().next).toBe("X");
      expect(store.getServerSnapshot().next).toBe("X");
      const unsubscribe = store.subscribe(vi.fn());
      await settle();
      expect(store.getSnapshot()).toEqual({
        previous: key.toUpperCase(),
        next: "X",
      });
      unsubscribe();
    },
  );

  it("supports Chromium's layout API without EventTarget methods", async () => {
    let key = "y";
    const env = {
      document: new EventTarget(),
      window: new EventTarget(),
      keyboard: {
        getLayoutMap: async () =>
          new Map([
            ["KeyZ", key],
            ["KeyX", "x"],
          ]),
      },
    };
    const store = createMoveShortcutLabelStore(() => env);
    const unsubscribe = store.subscribe(vi.fn());
    await settle();
    expect(store.getSnapshot()).toEqual({ previous: "Y", next: "X" });
    key = "w";
    env.window.dispatchEvent(new Event("focus"));
    await settle();
    expect(store.getSnapshot().previous).toBe("W");
    expect(() => unsubscribe()).not.toThrow();
    env.window.dispatchEvent(new Event("focus"));
  });

  it("learns labels from physical key events without guessing from the browser language", () => {
    const env = environment();
    const store = createMoveShortcutLabelStore(() => env);
    const unsubscribe = store.subscribe(vi.fn());
    expect(store.getSnapshot()).toEqual({ previous: null, next: "X" });
    press(env.document, "KeyY", "z");
    press(env.document, "KeyZ", "y", { ctrlKey: true });
    press(env.document, "KeyZ", "Process", { isComposing: true });
    expect(store.getSnapshot().previous).toBeNull();
    press(env.document, "KeyZ", "y");
    press(env.document, "KeyX", "x");
    expect(store.getSnapshot()).toEqual({ previous: "Y", next: "X" });
    press(env.document, "KeyZ", "w");
    expect(store.getSnapshot().previous).toBe("W");
    unsubscribe();
  });

  it("handles a denied layout API and still learns from key presses", async () => {
    const env = environment(async () => {
      throw new Error("Denied");
    });
    const store = createMoveShortcutLabelStore(() => env);
    const unsubscribe = store.subscribe(vi.fn());
    await settle();
    expect(store.getSnapshot()).toEqual({ previous: null, next: "X" });
    press(env.document, "KeyZ", "w");
    expect(store.getSnapshot().previous).toBe("W");
    unsubscribe();
  });

  it("shares one request across consumers and refreshes on layout changes and focus", async () => {
    let key = "z";
    const getLayoutMap = vi.fn(
      async () =>
        new Map([
          ["KeyZ", key],
          ["KeyX", "x"],
        ]),
    );
    const env = environment(getLayoutMap);
    const store = createMoveShortcutLabelStore(() => env);
    const first = store.subscribe(vi.fn());
    const second = store.subscribe(vi.fn());
    await settle();
    expect(getLayoutMap).toHaveBeenCalledTimes(1);
    first();
    key = "y";
    env.keyboard!.dispatchEvent(new Event("layoutchange"));
    await settle();
    expect(store.getSnapshot().previous).toBe("Y");
    key = "w";
    env.window.dispatchEvent(new Event("focus"));
    await settle();
    expect(store.getSnapshot().previous).toBe("W");
    second();
    env.window.dispatchEvent(new Event("focus"));
    expect(getLayoutMap).toHaveBeenCalledTimes(3);
  });

  it("ignores stale or unmounted asynchronous layout results", async () => {
    const pending: ((map: ReadonlyMap<string, string>) => void)[] = [];
    const env = environment(
      () => new Promise((resolve) => pending.push(resolve)),
    );
    const store = createMoveShortcutLabelStore(() => env);
    const unsubscribe = store.subscribe(vi.fn());
    env.window.dispatchEvent(new Event("focus"));
    pending[1](
      new Map([
        ["KeyZ", "y"],
        ["KeyX", "x"],
      ]),
    );
    await settle();
    pending[0](
      new Map([
        ["KeyZ", "z"],
        ["KeyX", "x"],
      ]),
    );
    await settle();
    expect(store.getSnapshot().previous).toBe("Y");
    env.window.dispatchEvent(new Event("focus"));
    unsubscribe();
    pending[2](new Map([["KeyZ", "w"]]));
    await settle();
    expect(store.getSnapshot().previous).toBe("Y");
  });
});
