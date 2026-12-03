import { describe, expect, it } from "vitest";
import {
  commonMovePlacementPrefixLength,
  currentMoveIndex,
  isMoveRating,
  moveRatingForShortcut,
  toggleMoveRating,
} from "./moveRatings";

const move = (col: number, row = 0, rotation = 0, meeplePosition = 0) => ({
  col,
  row,
  rotation,
  meeplePosition,
});

describe("currentMoveIndex", () => {
  it("does not rate the starting tile", () => {
    expect(currentMoveIndex(0)).toBeNull();
  });

  it("keeps all phases of a turn attached to the same move", () => {
    expect(currentMoveIndex(1)).toBe(0);
    expect(currentMoveIndex(2)).toBe(0);
    expect(currentMoveIndex(3)).toBe(0);
    expect(currentMoveIndex(4)).toBe(1);
  });
});

describe("moveRatingForShortcut", () => {
  it("maps the number keys to move ratings", () => {
    expect(moveRatingForShortcut("1")).toBe("terrible");
    expect(moveRatingForShortcut("2")).toBe("bad");
    expect(moveRatingForShortcut("3")).toBe("questionable");
    expect(moveRatingForShortcut("4")).toBe("great");
  });

  it("ignores unrelated keys", () => {
    expect(moveRatingForShortcut("5")).toBeUndefined();
    expect(moveRatingForShortcut("ArrowRight")).toBeUndefined();
  });
});

describe("isMoveRating", () => {
  it("accepts drawing-tool ratings and rejects other drag data", () => {
    expect(isMoveRating("terrible")).toBe(true);
    expect(isMoveRating("questionable")).toBe(true);
    expect(isMoveRating("excellent")).toBe(false);
    expect(isMoveRating("")).toBe(false);
  });
});

describe("toggleMoveRating", () => {
  it("removes the rating when the same choice is selected again", () => {
    expect(toggleMoveRating("terrible", "terrible")).toBeNull();
  });

  it("sets or replaces the rating when a different choice is selected", () => {
    expect(toggleMoveRating(undefined, "bad")).toBe("bad");
    expect(toggleMoveRating("bad", "great")).toBe("great");
  });
});

describe("commonMovePlacementPrefixLength", () => {
  it("preserves existing move ratings when another move is appended", () => {
    expect(commonMovePlacementPrefixLength([move(1)], [move(1), move(2)])).toBe(
      1,
    );
  });

  it("treats adding or changing a meeple as the same tile placement", () => {
    expect(commonMovePlacementPrefixLength([move(1)], [move(1, 0, 0, 4)])).toBe(
      1,
    );
  });

  it("stops at the first changed tile placement", () => {
    expect(
      commonMovePlacementPrefixLength(
        [move(1), move(2), move(3)],
        [move(1), move(4), move(3)],
      ),
    ).toBe(1);
  });
});
