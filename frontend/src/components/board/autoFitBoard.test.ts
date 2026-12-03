import { describe, expect, it } from "vitest";
import { autoFitTarget, type Rect } from "./autoFitBoard";

const viewport = { left: 24, top: 24, right: 976, bottom: 776 };
const board = { left: 200, top: 200, right: 800, bottom: 700 };
const navigation = { left: 250, top: 650, right: 750, bottom: 800 };

function fittedBounds(
  bounds: Rect,
  target: NonNullable<ReturnType<typeof autoFitTarget>>,
): Rect {
  const width = (bounds.right - bounds.left) * target.ratio;
  const height = (bounds.bottom - bounds.top) * target.ratio;
  return {
    left: target.x - width / 2,
    right: target.x + width / 2,
    top: target.y - height / 2,
    bottom: target.y + height / 2,
  };
}

describe("auto-fit board", () => {
  it("leaves a fully visible board alone", () => {
    const centered = { ...board, top: 150, bottom: 650 };
    expect(autoFitTarget(centered, viewport, [])).toBeNull();
  });

  it("pans clear of navigation without reducing tile size", () => {
    const target = autoFitTarget(board, viewport, [navigation])!;
    expect(target.ratio).toBe(1);
    expect(fittedBounds(board, target)).toEqual({
      ...board,
      top: 150,
      bottom: 650,
    });
  });

  it("zooms out to fit a large board above the expanded timeline", () => {
    const large = { left: -200, top: -100, right: 1200, bottom: 1000 };
    const timeline = { left: 100, top: 500, right: 900, bottom: 800 };
    const target = autoFitTarget(large, viewport, [timeline])!;
    expect(target.ratio).toBeLessThan(1);
    const fitted = fittedBounds(large, target);
    expect(fitted.left).toBeGreaterThanOrEqual(viewport.left);
    expect(fitted.right).toBeLessThanOrEqual(viewport.right);
    expect(fitted.top).toBeGreaterThanOrEqual(viewport.top);
    expect(fitted.bottom).toBeLessThanOrEqual(timeline.top);
  });

  it("uses free space beside a corner overlay", () => {
    const corner = { left: 24, top: 24, right: 220, bottom: 300 };
    const small = { left: 100, top: 100, right: 400, bottom: 400 };
    const target = autoFitTarget(small, viewport, [corner])!;
    expect(target.ratio).toBe(1);
    expect(fittedBounds(small, target).left).toBeGreaterThanOrEqual(220);
    expect(target.x).toBe(500);
  });

  it("zooms back in when returning to a smaller board", () => {
    const small = { left: 450, top: 350, right: 550, bottom: 450 };
    const target = autoFitTarget(small, viewport, [navigation], 4)!;
    expect(target.ratio).toBe(4);
    const fitted = fittedBounds(small, target);
    expect(fitted.top).toBeGreaterThanOrEqual(viewport.top);
    expect(fitted.bottom).toBeLessThanOrEqual(navigation.top);
  });

  it("restores the board size after showing and hiding the score graph", () => {
    const scoreGraph = { left: 100, top: 400, right: 900, bottom: 800 };
    const original = autoFitTarget(board, viewport, [navigation], 4)!;
    const graphOpen = autoFitTarget(
      board,
      viewport,
      [navigation, scoreGraph],
      4,
    )!;
    expect(graphOpen.ratio).toBeLessThan(original.ratio);
    const smallerBoard = fittedBounds(board, graphOpen);
    const graphClosed = autoFitTarget(
      smallerBoard,
      viewport,
      [navigation],
      4 / graphOpen.ratio,
    )!;
    expect(graphClosed.ratio).toBeGreaterThan(1);
    const restored = fittedBounds(smallerBoard, graphClosed);
    const expected = fittedBounds(board, original);
    expect(restored.left).toBeCloseTo(expected.left);
    expect(restored.top).toBeCloseTo(expected.top);
    expect(restored.right).toBeCloseTo(expected.right);
    expect(restored.bottom).toBeCloseTo(expected.bottom);
  });

  it("gives the same close fit on load from different starting zoom levels", () => {
    const zoomedOut = { left: 350, top: 325, right: 650, bottom: 575 };
    const zoomedIn = { left: -100, top: -50, right: 1100, bottom: 950 };
    const restored = autoFitTarget(zoomedOut, viewport, [navigation], 8)!;
    const advanced = autoFitTarget(zoomedIn, viewport, [navigation])!;
    expect(restored.ratio).toBeGreaterThan(1);
    expect(fittedBounds(zoomedOut, restored)).toEqual(
      fittedBounds(zoomedIn, advanced),
    );
    expect(
      autoFitTarget(fittedBounds(zoomedOut, restored), viewport, [navigation]),
    ).toBeNull();
  });

  it("caps the initial fit at the camera's maximum zoom", () => {
    const small = { left: 450, top: 350, right: 550, bottom: 450 };
    expect(autoFitTarget(small, viewport, [], 2)!.ratio).toBe(2);
  });

  it("handles an overlay covering the whole viewport", () => {
    expect(
      autoFitTarget(board, viewport, [
        { left: 0, top: 0, right: 1000, bottom: 800 },
      ]),
    ).toBeNull();
  });

  it("keeps the board centered when move 24 adds a southern placeholder", () => {
    // Bounds from the reported game: 8x9 cells before placement, 8x10 after.
    const screen = { left: 62, top: 63, right: 1980, bottom: 1029 };
    const controls = [
      { left: 853, top: 973, right: 1236, bottom: 1075 },
      { left: 30, top: 949, right: 142, bottom: 1061 },
    ];
    const before = { left: 805, top: 276, right: 1285, bottom: 816 };
    const after = { left: 805, top: 246, right: 1285, bottom: 846 };
    const beforeFit = autoFitTarget(before, screen, controls, 4)!;
    const afterFit = autoFitTarget(after, screen, controls, 4)!;
    expect(Math.abs(afterFit.x - beforeFit.x)).toBeLessThan(50);
    expect(afterFit.x).toBeLessThan(1100);
    expect(fittedBounds(after, afterFit).bottom).toBeLessThanOrEqual(
      controls[0].top,
    );

    // The centered result must also recover from the previously wrong fit.
    const displaced = {
      ...after,
      left: after.left + 563,
      right: after.right + 563,
    };
    expect(autoFitTarget(displaced, screen, controls, 4)!.x).toBeCloseTo(
      afterFit.x,
    );
    const settled = autoFitTarget(
      fittedBounds(after, afterFit),
      screen,
      controls,
      4 / afterFit.ratio,
    );
    expect(settled).toBeNull();
  });

  it("keeps tall boards above navigation as their aspect ratio changes", () => {
    const screen = { left: 24, top: 24, right: 1976, bottom: 976 };
    const controls = [
      { left: 800, top: 800, right: 1200, bottom: 976 },
      { left: 24, top: 850, right: 140, bottom: 976 },
    ];
    for (const right of [1976, 1576]) {
      // Closing/opening a side panel changes the available width. Neither
      // layout should let a taller board jump into a gap beside navigation.
      const available = { ...screen, right };
      for (const height of [600, 700, 800, 900, 1000]) {
        const bounds = { left: 0, top: 0, right: 400, bottom: height };
        const target = autoFitTarget(bounds, available, controls, 4)!;
        expect(target.x).toBe((available.left + available.right) / 2);
        expect(fittedBounds(bounds, target).bottom).toBeLessThanOrEqual(800);
        expect(
          autoFitTarget(
            fittedBounds(bounds, target),
            available,
            controls,
            4 / target.ratio,
          ),
        ).toBeNull();
      }
    }
  });

  it("recenters horizontally at maximum zoom despite asymmetric corner controls", () => {
    const screen = { left: 74, top: 67, right: 1677, bottom: 1245 };
    const controls = [
      { left: 71, top: 1097, right: 219, bottom: 1245 },
      { left: 564, top: 1119, right: 1223, bottom: 1245 },
      { left: 1565, top: 67, right: 1677, bottom: 1245 },
    ];
    const shifted = { left: 293, top: 155, right: 1493, bottom: 1055 };
    const target = autoFitTarget(shifted, screen, controls, 1)!;
    expect(target.ratio).toBe(1);
    expect(target.x).toBe((screen.left + screen.right) / 2);
    expect(fittedBounds(shifted, target).right).toBeLessThan(controls[2].left);
    expect(
      autoFitTarget(fittedBounds(shifted, target), screen, controls, 1),
    ).toBeNull();
  });
});
