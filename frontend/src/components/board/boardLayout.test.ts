import { describe, expect, it } from "vitest";
import {
  drawingSurfaceBounds,
  panAfterViewportResize,
  panToCenterBoardPoint,
} from "./boardLayout";

describe("board layout", () => {
  it("centers a board point with the HTML transform origin", () => {
    const viewport = { width: 1200, height: 800 };
    const boardSize = { width: 600, height: 600 };
    const boardPoint = { x: 330, y: 330 };
    const scale = 1.5;
    const pan = panToCenterBoardPoint(boardPoint, viewport, boardSize, scale);
    const transformOrigin = {
      x: boardSize.width / 2,
      y: boardSize.height / 2,
    };

    expect(
      transformOrigin.x + scale * (boardPoint.x - transformOrigin.x + pan.x),
    ).toBe(viewport.width / 2);
    expect(
      transformOrigin.y + scale * (boardPoint.y - transformOrigin.y + pan.y),
    ).toBe(viewport.height / 2);
  });

  it("keeps the current board position relative to the viewport center", () => {
    expect(
      panAfterViewportResize(
        { x: -120, y: 40 },
        { width: 1108, height: 800 },
        { width: 1382, height: 800 },
        1.5,
      ),
    ).toEqual({ x: -120 + 274 / 3, y: 40 });
  });

  it("adjusts both axes when the board viewport changes size", () => {
    expect(
      panAfterViewportResize(
        { x: 10, y: 20 },
        { width: 1000, height: 700 },
        { width: 800, height: 600 },
        2,
      ),
    ).toEqual({ x: -40, y: -5 });
  });

  it("retains the original drawing area for a compact board", () => {
    expect(drawingSurfaceBounds([{ row: 0, col: 0 }])).toEqual({
      x: 0,
      y: 0,
      width: 600,
      height: 600,
    });
  });

  it("expands the drawing area beyond every original board edge", () => {
    expect(
      drawingSurfaceBounds([
        { row: -6, col: -6 },
        { row: 5, col: 5 },
      ]),
    ).toEqual({
      x: -60,
      y: -60,
      width: 720,
      height: 720,
    });
  });
});
