const DOUBLE_TAP_DELAY = 350;
const DOUBLE_TAP_DISTANCE = 36;
const ZOOM_DRAG_DISTANCE = 240;

export type TapPosition = {
  time: number;
  x: number;
  y: number;
};

export function isDoubleTap(
  previousTap: TapPosition,
  currentTap: TapPosition,
): boolean {
  return (
    currentTap.time - previousTap.time <= DOUBLE_TAP_DELAY &&
    Math.hypot(currentTap.x - previousTap.x, currentTap.y - previousTap.y) <=
      DOUBLE_TAP_DISTANCE
  );
}

export function oneHandZoomScale(
  startScale: number,
  verticalDrag: number,
): number {
  return startScale * Math.exp(verticalDrag / ZOOM_DRAG_DISTANCE);
}
