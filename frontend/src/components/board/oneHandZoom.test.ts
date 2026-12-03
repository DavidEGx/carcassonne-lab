import { describe, expect, it } from "vitest";
import { isDoubleTap, oneHandZoomScale } from "./oneHandZoom";

describe("one-hand zoom", () => {
  it("recognizes a nearby second tap within the gesture window", () => {
    expect(
      isDoubleTap({ time: 100, x: 120, y: 240 }, { time: 380, x: 130, y: 250 }),
    ).toBe(true);
  });

  it("rejects a second tap that is too late or too far away", () => {
    expect(
      isDoubleTap({ time: 100, x: 120, y: 240 }, { time: 451, x: 120, y: 240 }),
    ).toBe(false);
    expect(
      isDoubleTap({ time: 100, x: 120, y: 240 }, { time: 300, x: 160, y: 240 }),
    ).toBe(false);
  });

  it("zooms in when dragging down and out when dragging up", () => {
    expect(oneHandZoomScale(1.5, 100)).toBeGreaterThan(1.5);
    expect(oneHandZoomScale(1.5, -100)).toBeLessThan(1.5);
    expect(oneHandZoomScale(1.5, 0)).toBe(1.5);
  });
});
