export type DeviceProfile = {
  coarsePointer: boolean;
  maxTouchPoints: number;
  screenHeight: number;
  screenWidth: number;
  userAgent: string;
};

export function isAppleTablet(profile: DeviceProfile) {
  return (
    /iPad/i.test(profile.userAgent) ||
    (/Macintosh/i.test(profile.userAgent) && profile.maxTouchPoints > 1)
  );
}

export function isLikelyTablet(profile: DeviceProfile) {
  const shortestScreenSide = Math.min(
    profile.screenWidth,
    profile.screenHeight,
  );

  if (isAppleTablet(profile)) return true;

  if (
    /Android/i.test(profile.userAgent) &&
    !/Mobile/i.test(profile.userAgent)
  ) {
    return shortestScreenSide >= 600;
  }

  return (
    profile.coarsePointer &&
    profile.maxTouchPoints > 1 &&
    shortestScreenSide >= 600
  );
}

export function currentDeviceProfile(): DeviceProfile {
  return {
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    maxTouchPoints: navigator.maxTouchPoints,
    screenHeight: window.screen.height,
    screenWidth: window.screen.width,
    userAgent: navigator.userAgent,
  };
}

export function isStandalonePwa() {
  const appleNavigator = navigator as Navigator & { standalone?: boolean };

  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    appleNavigator.standalone === true
  );
}
