import { describe, expect, it } from "vitest";
import { getRealizedScoreShare, getScoreBalance } from "./scoreBalance";

describe("getRealizedScoreShare", () => {
  it("returns the realized portion of a player's total", () => {
    expect(getRealizedScoreShare(12, 20)).toBe(60);
    expect(getRealizedScoreShare(0, 8)).toBe(0);
  });

  it("treats an empty score as fully realized", () => {
    expect(getRealizedScoreShare(0, 0)).toBe(100);
  });
});

describe("getScoreBalance", () => {
  it("centers a scoreless or level game", () => {
    expect(getScoreBalance(0, 0)).toEqual({
      difference: 0,
      firstShare: 50,
      markerPosition: 50,
    });
    expect(getScoreBalance(8, 8).firstShare).toBe(50);
  });

  it("moves from the center according to the score advantage", () => {
    expect(getScoreBalance(20, 16).firstShare).toBeCloseTo(55.88, 2);
    expect(getScoreBalance(20, 10).firstShare).toBeCloseTo(62.5, 2);
    expect(getScoreBalance(20, 30).firstShare).toBeCloseTo(37.5, 2);
  });

  it("keeps the difference label visible at extreme scores", () => {
    expect(getScoreBalance(1000, 0).markerPosition).toBe(94);
    expect(getScoreBalance(0, 1000).markerPosition).toBe(6);
  });
});
