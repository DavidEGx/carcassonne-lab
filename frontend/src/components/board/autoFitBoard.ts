export type Rect = { left: number; top: number; right: number; bottom: number };
type FitTarget = { ratio: number; x: number; y: number; distance: number };

/** Fit the board within a stable clear rectangle, including at maximum zoom. */
export function autoFitTarget(
  board: Rect,
  viewport: Rect,
  overlays: Rect[],
  maxRatio = 1,
): FitTarget | null {
  // Overlay edges delimit the maximal unobstructed rectangles. Enumerating
  // horizontal spans keeps this small even when the timeline is expanded.
  const xs = [
    ...new Set([
      viewport.left,
      viewport.right,
      ...overlays.flatMap((r) => [r.left, r.right]),
    ]),
  ]
    .filter((x) => x >= viewport.left && x <= viewport.right)
    .sort((a, b) => a - b);
  const centerX = (board.left + board.right) / 2;
  const centerY = (board.top + board.bottom) / 2;
  const viewportCenterX = (viewport.left + viewport.right) / 2;
  const viewportCenterY = (viewport.top + viewport.bottom) / 2;
  // Choose the usable rectangle from layout alone. Optimizing zoom for the
  // current board shape can switch between the area above navigation and a
  // taller side gap as a single tile/placeholder is added. Prefer the widest
  // clear area, then the tallest gap within it, so moves cannot change it.
  const centerDistance = (r: Rect) =>
    Math.hypot(
      (r.left + r.right) / 2 - viewportCenterX,
      (r.top + r.bottom) / 2 - viewportCenterY,
    );
  let available: Rect | null = null;
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      let gaps = [{ top: viewport.top, bottom: viewport.bottom }];
      for (const overlay of overlays) {
        if (overlay.left >= xs[j] || overlay.right <= xs[i]) continue;
        gaps = gaps.flatMap((gap) => {
          if (overlay.top >= gap.bottom || overlay.bottom <= gap.top)
            return [gap];
          return [
            { top: gap.top, bottom: Math.min(gap.bottom, overlay.top) },
            { top: Math.max(gap.top, overlay.bottom), bottom: gap.bottom },
          ].filter((r) => r.bottom > r.top);
        });
      }
      for (const gap of gaps) {
        const candidate = {
          left: xs[i],
          right: xs[j],
          top: gap.top,
          bottom: gap.bottom,
        };
        const width = candidate.right - candidate.left;
        const height = candidate.bottom - candidate.top;
        const bestWidth = available ? available.right - available.left : 0;
        const bestHeight = available ? available.bottom - available.top : 0;
        if (
          !available ||
          width > bestWidth ||
          (width === bestWidth && height > bestHeight) ||
          (width === bestWidth &&
            height === bestHeight &&
            centerDistance(candidate) < centerDistance(available))
        )
          available = candidate;
      }
    }
  }
  if (!available) return null;
  const ratio = Math.min(
    maxRatio,
    (available.right - available.left) / (board.right - board.left),
    (available.bottom - available.top) / (board.bottom - board.top),
  );
  const halfWidth = ((board.right - board.left) * ratio) / 2;
  const halfHeight = ((board.bottom - board.top) * ratio) / 2;
  const x = Math.max(
    available.left + halfWidth,
    Math.min(available.right - halfWidth, viewportCenterX),
  );
  const y = Math.max(
    available.top + halfHeight,
    Math.min(available.bottom - halfHeight, viewportCenterY),
  );
  const best = { ratio, x, y, distance: Math.hypot(x - centerX, y - centerY) };
  if (
    Math.abs(best.ratio - 1) *
      Math.max(board.right - board.left, board.bottom - board.top) <=
      0.5 &&
    best.distance <= 0.5
  )
    return null;
  return best;
}
