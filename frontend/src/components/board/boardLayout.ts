export const TILE_SIZE = 60;
export const BOARD_ORIGIN = 300;
export const INITIAL_SCALE = 1.5;
export const BASE_BOARD_SIZE = 600;

type Point = {
  x: number;
  y: number;
};

type ViewportSize = {
  width: number;
  height: number;
};

export type BoardSurfaceBounds = ViewportSize & {
  x: number;
  y: number;
};

export function drawingSurfaceBounds(
  tilePositions: readonly { row: number; col: number }[],
): BoardSurfaceBounds {
  let left = 0;
  let top = 0;
  let right = BASE_BOARD_SIZE;
  let bottom = BASE_BOARD_SIZE;

  for (const { row, col } of tilePositions) {
    const tileLeft = BOARD_ORIGIN + col * TILE_SIZE;
    const tileTop = BOARD_ORIGIN + row * TILE_SIZE;
    left = Math.min(left, tileLeft);
    top = Math.min(top, tileTop);
    right = Math.max(right, tileLeft + TILE_SIZE);
    bottom = Math.max(bottom, tileTop + TILE_SIZE);
  }

  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function panToCenterBoardPoint(
  boardPoint: Point,
  viewport: ViewportSize,
  boardSize: ViewportSize,
  scale: number,
): Point {
  const transformOrigin = {
    x: boardSize.width / 2,
    y: boardSize.height / 2,
  };

  return {
    x:
      (viewport.width / 2 - transformOrigin.x) / scale -
      boardPoint.x +
      transformOrigin.x,
    y:
      (viewport.height / 2 - transformOrigin.y) / scale -
      boardPoint.y +
      transformOrigin.y,
  };
}

export function panAfterViewportResize(
  pan: Point,
  previousViewport: ViewportSize,
  nextViewport: ViewportSize,
  scale: number,
): Point {
  return {
    x: pan.x + (nextViewport.width - previousViewport.width) / (2 * scale),
    y: pan.y + (nextViewport.height - previousViewport.height) / (2 * scale),
  };
}
