export const MOBILE_VIEWPORT_QUERY =
  "(max-width: 768px), (max-width: 900px) and (orientation: portrait) and (pointer: coarse)";

export const isMobileViewport = () =>
  window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;
