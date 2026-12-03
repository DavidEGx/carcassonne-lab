import { describe, expect, it } from "vitest";
import {
  type DeviceProfile,
  isAppleTablet,
  isLikelyTablet,
} from "./pwaInstall";

const profile = (overrides: Partial<DeviceProfile> = {}): DeviceProfile => ({
  coarsePointer: true,
  maxTouchPoints: 5,
  screenHeight: 1180,
  screenWidth: 820,
  userAgent: "",
  ...overrides,
});

describe("tablet install promotion detection", () => {
  it("recognizes iPads with their mobile user agent", () => {
    const ipad = profile({ userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0)" });

    expect(isAppleTablet(ipad)).toBe(true);
    expect(isLikelyTablet(ipad)).toBe(true);
  });

  it("recognizes iPadOS desktop-class user agents", () => {
    const ipad = profile({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
    });

    expect(isAppleTablet(ipad)).toBe(true);
    expect(isLikelyTablet(ipad)).toBe(true);
  });

  it("recognizes Android tablets without the Mobile token", () => {
    expect(
      isLikelyTablet(
        profile({ userAgent: "Mozilla/5.0 (Linux; Android 15; Tablet)" }),
      ),
    ).toBe(true);
  });

  it("does not classify smartphones as tablets", () => {
    expect(
      isLikelyTablet(
        profile({
          screenHeight: 932,
          screenWidth: 430,
          userAgent: "Mozilla/5.0 (Linux; Android 15; Mobile)",
        }),
      ),
    ).toBe(false);
  });

  it("does not classify ordinary desktop browsers as tablets", () => {
    expect(
      isLikelyTablet(
        profile({
          coarsePointer: false,
          maxTouchPoints: 0,
          screenHeight: 1080,
          screenWidth: 1920,
          userAgent: "Mozilla/5.0 (X11; Linux x86_64)",
        }),
      ),
    ).toBe(false);
  });
});
