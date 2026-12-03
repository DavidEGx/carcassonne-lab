import { describe, expect, it } from "vitest";
import {
  isMobileMenuPanel,
  isMobilePanelDismissible,
  mobilePanelSwipeAction,
} from "./mobilePanelGestures";

describe("mobilePanelSwipeAction", () => {
  it("opens tiles for a right swipe that starts on the bottom bar", () => {
    expect(
      mobilePanelSwipeAction({
        activePanel: "",
        deltaX: 70,
        deltaY: 8,
        startedOnBottomBar: true,
      }),
    ).toBe("open-tiles");
  });

  it("does not open tiles when the right swipe starts off the bottom bar", () => {
    expect(
      mobilePanelSwipeAction({
        activePanel: "",
        deltaX: 70,
        deltaY: 8,
        startedOnBottomBar: false,
      }),
    ).toBeNull();
  });

  it.each([
    "tiles",
    "menu",
    "search",
    "tournaments",
    "bga",
    "settings",
    "about",
  ])("closes the %s panel for a left swipe anywhere", (activePanel) => {
    expect(
      mobilePanelSwipeAction({
        activePanel,
        deltaX: -70,
        deltaY: 8,
        startedOnBottomBar: false,
      }),
    ).toBe("close-panel");
  });

  it("ignores short and predominantly vertical movements", () => {
    expect(
      mobilePanelSwipeAction({
        activePanel: "tiles",
        deltaX: -30,
        deltaY: 2,
        startedOnBottomBar: false,
      }),
    ).toBeNull();
    expect(
      mobilePanelSwipeAction({
        activePanel: "tiles",
        deltaX: -60,
        deltaY: 55,
        startedOnBottomBar: false,
      }),
    ).toBeNull();
  });

  it("does not dismiss unlisted panels", () => {
    expect(
      mobilePanelSwipeAction({
        activePanel: "unknown",
        deltaX: -70,
        deltaY: 8,
        startedOnBottomBar: false,
      }),
    ).toBeNull();
  });
});

describe("isMobilePanelDismissible", () => {
  it.each([
    "tiles",
    "menu",
    "search",
    "tournaments",
    "bga",
    "settings",
    "about",
  ])("allows board taps to dismiss the %s panel", (activePanel) => {
    expect(isMobilePanelDismissible(activePanel)).toBe(true);
  });

  it("does not dismiss unlisted panels from a board tap", () => {
    expect(isMobilePanelDismissible("unknown")).toBe(false);
  });
});

describe("isMobileMenuPanel", () => {
  it.each(["menu", "search", "tournaments", "bga", "settings", "about"])(
    "treats %s as part of the mobile menu flow",
    (activePanel) => {
      expect(isMobileMenuPanel(activePanel)).toBe(true);
    },
  );

  it.each(["", "tiles", "unknown"])(
    "does not treat %s as part of the mobile menu flow",
    (activePanel) => {
      expect(isMobileMenuPanel(activePanel)).toBe(false);
    },
  );
});
