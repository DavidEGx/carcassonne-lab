import { afterEach, describe, expect, it, vi } from "vitest";
import { boardBackgrounds, retinaWoodBackground } from "../boardBackgrounds";
import { getDefaultSettings, getSettings } from "./SettingsContext";
import { MOBILE_VIEWPORT_QUERY } from "../responsive";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("default art style", () => {
  it("uses Abstractsonne in light mode", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });

    expect(getDefaultSettings()).toMatchObject({
      art_style: "abstractsonne",
      art_filter: "none",
      theme: "light",
    });
  });

  it("uses unsaturated Abstractsonne in dark mode", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });

    expect(getDefaultSettings()).toMatchObject({
      art_style: "abstractsonne",
      art_filter: "unsaturated",
      theme: "dark",
    });
  });
});

describe("saved art filters", () => {
  it.each([
    [{ art_style: "abstractsonneunsaturated" }, "abstractsonne", "unsaturated"],
    [{ art_style: "abstractsonnegrey" }, "abstractsonne", "grayscale"],
    [{ art_style: "c2" }, "c2", "none"],
    [
      { art_style: "steampunk-v3", art_filter: "grayscale" },
      "steampunk-v3",
      "grayscale",
    ],
    [
      { art_style: "steampunk-v3", art_filter: "invalid" },
      "steampunk-v3",
      "none",
    ],
  ])("converts %j to an art style and filter", (stored, style, filter) => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify(stored),
    });

    expect(getSettings()).toMatchObject({
      art_style: style,
      art_filter: filter,
    });
  });
});

describe("tile timeline preference", () => {
  it("restores each saved layout", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });

    for (const view of ["closed", "single", "players", "scores", "stats"]) {
      vi.stubGlobal("localStorage", {
        getItem: () => JSON.stringify({ tileTimelineView: view }),
      });
      expect(getSettings().tileTimelineView).toBe(view);
    }
  });

  it("defaults old and invalid preferences to closed", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });

    for (const storedSettings of [
      { theme: "dark" },
      { tileTimelineView: "unknown" },
    ]) {
      vi.stubGlobal("localStorage", {
        getItem: () => JSON.stringify(storedSettings),
      });
      expect(getSettings().tileTimelineView).toBe("closed");
    }
  });
});

describe("auto-fit margin preference", () => {
  it("defaults to 5 pixels on mobile and 24 on desktop in either theme", () => {
    for (const mobile of [true, false]) {
      for (const dark of [true, false]) {
        vi.stubGlobal("window", {
          matchMedia: (query: string) => ({
            matches: query === MOBILE_VIEWPORT_QUERY ? mobile : dark,
          }),
        });
        vi.stubGlobal("localStorage", { getItem: () => "{}" });
        expect(getDefaultSettings().autoFitMargin).toBe(mobile ? 5 : 24);
        expect(getSettings().autoFitMargin).toBe(mobile ? 5 : 24);
      }
    }
  });

  it("preserves a saved custom margin on mobile", () => {
    vi.stubGlobal("window", {
      matchMedia: (query: string) => ({
        matches: query === MOBILE_VIEWPORT_QUERY,
      }),
    });
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ autoFitMargin: 128 }),
    });
    expect(getSettings().autoFitMargin).toBe(128);
  });

  it("uses 24 pixels for existing settings without a margin", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ autoFitBoard: true }),
    });
    expect(getSettings()).toMatchObject({
      autoFitBoard: true,
      autoFitMargin: 24,
    });
  });

  it("restores margins, including zero, and normalizes invalid saved values", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    for (const [saved, expected] of [
      [0, 0],
      [5, 5],
      [24, 24],
      [64, 64],
      [-8, 0],
      [100, 100],
      [128, 128],
      [200, 200],
      [256, 256],
      [300, 256],
      [13, 13],
      ["24", 24],
      [null, 24],
    ]) {
      vi.stubGlobal("localStorage", {
        getItem: () => JSON.stringify({ autoFitMargin: saved }),
      });
      expect(getSettings().autoFitMargin).toBe(expected);
    }
  });
});

describe("score graph preferences", () => {
  it("defaults to board scores and preserves the previous unfinished-points preference", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    expect(getDefaultSettings()).toMatchObject({
      scoreGraphShowBoard: true,
      scoreGraphShowTotal: false,
      scoreGraphShowDifference: false,
      scoreGraphShowBoardDifference: false,
    });
    for (const value of [true, false, undefined, "true", null]) {
      vi.stubGlobal("localStorage", {
        getItem: () => JSON.stringify({ scoreGraphIncludeUnfinished: value }),
      });
      expect(getSettings()).toMatchObject({
        scoreGraphShowBoard: true,
        scoreGraphShowTotal: value === true,
      });
    }
  });

  it("restores independent score choices, including an explicit total override", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    for (const board of [true, false]) {
      for (const total of [true, false]) {
        vi.stubGlobal("localStorage", {
          getItem: () =>
            JSON.stringify({
              scoreGraphShowBoard: board,
              scoreGraphShowTotal: total,
              scoreGraphIncludeUnfinished: true,
            }),
        });
        expect(getSettings()).toMatchObject({
          scoreGraphShowBoard: board,
          scoreGraphShowTotal: total,
        });
      }
    }
  });

  it("restores the difference preference only for boolean true", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    for (const value of [true, false, undefined, "true", null]) {
      vi.stubGlobal("localStorage", {
        getItem: () =>
          JSON.stringify({
            scoreGraphShowDifference: value,
            scoreGraphShowBoardDifference: value,
          }),
      });
      expect(getSettings().scoreGraphShowDifference).toBe(value === true);
      expect(getSettings().scoreGraphShowBoardDifference).toBe(value === true);
    }
  });

  it("ignores malformed score choices", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    vi.stubGlobal("localStorage", {
      getItem: () =>
        JSON.stringify({
          scoreGraphShowBoard: "false",
          scoreGraphShowTotal: "true",
        }),
    });
    expect(getSettings()).toMatchObject({
      scoreGraphShowBoard: true,
      scoreGraphShowTotal: false,
    });
  });
});

describe("saved board backgrounds", () => {
  it("resolves all 17 bundled textures to distinct URLs", () => {
    const urls = boardBackgrounds.map(({ src }) => src);
    expect(urls).toHaveLength(17);
    const missing = boardBackgrounds
      .filter(({ src }) => typeof src !== "string" || src.length === 0)
      .map(({ file }) => file);
    expect(missing).toEqual([]);
    expect(new Set(urls).size).toBe(urls.length);
  });

  const terrazzo = boardBackgrounds.find(
    ({ file }) => file === "dark-grey-terrazzo.png",
  )!.src;
  const cork = boardBackgrounds.find(
    ({ file }) => file === "cork-board.png",
  )!.src;

  it.each([
    [terrazzo, terrazzo],
    ["/assets/retina_wood-Dasm1nPh.png", retinaWoodBackground],
    ["/src/assets/backgrounds/cork-board.png", cork],
    ["data:image/png;base64,AAAA", "data:image/png;base64,AAAA"],
    ["", ""],
  ])("restores %s", (background, expected) => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ background }),
    });

    expect(getSettings().background).toBe(expected);
  });
});
