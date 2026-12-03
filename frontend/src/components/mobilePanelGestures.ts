export type MobilePanelSwipeAction = "open-tiles" | "close-panel" | null;

const MIN_SWIPE_DISTANCE = 48;
const HORIZONTAL_BIAS = 1.2;
const MOBILE_MENU_PANELS = [
  "menu",
  "lines",
  "search",
  "tournaments",
  "bga",
  "settings",
  "about",
];

export function isMobileMenuPanel(activePanel: string): boolean {
  return MOBILE_MENU_PANELS.includes(activePanel);
}

export function isMobilePanelDismissible(activePanel: string): boolean {
  return activePanel === "tiles" || isMobileMenuPanel(activePanel);
}

export function mobilePanelSwipeAction({
  activePanel,
  deltaX,
  deltaY,
  startedOnBottomBar,
}: {
  activePanel: string;
  deltaX: number;
  deltaY: number;
  startedOnBottomBar: boolean;
}): MobilePanelSwipeAction {
  const horizontalDistance = Math.abs(deltaX);
  const verticalDistance = Math.abs(deltaY);

  if (
    horizontalDistance < MIN_SWIPE_DISTANCE ||
    horizontalDistance < verticalDistance * HORIZONTAL_BIAS
  ) {
    return null;
  }

  if (deltaX > 0 && startedOnBottomBar) {
    return "open-tiles";
  }

  if (deltaX < 0 && isMobilePanelDismissible(activePanel)) {
    return "close-panel";
  }

  return null;
}
