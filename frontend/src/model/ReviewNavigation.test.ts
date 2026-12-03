import { describe, expect, test } from "vitest";
import {
  moveReviewMovePosition,
  moveReviewPosition,
  reviewMovementNumber,
  reviewMovementPosition,
} from "./ReviewNavigation";

describe("review navigation", () => {
  test("skips automatic scoring positions when moving forward", () => {
    const positions = [0];

    while (positions[positions.length - 1] !== 6) {
      positions.push(
        moveReviewPosition(positions[positions.length - 1], 1, 1, 6),
      );
    }

    expect(positions).toEqual([0, 1, 3, 4, 6]);
  });

  test("skips automatic scoring positions when moving backward", () => {
    const positions = [6];

    while (positions[positions.length - 1] !== 0) {
      positions.push(
        moveReviewPosition(positions[positions.length - 1], -1, 1, 6),
      );
    }

    expect(positions).toEqual([6, 4, 3, 1, 0]);
  });

  test("keeps the same phase when moving by a full turn", () => {
    expect(moveReviewPosition(0, 1, 3, 9)).toBe(3);
    expect(moveReviewPosition(1, 1, 3, 9)).toBe(4);
    expect(moveReviewPosition(6, -1, 3, 9)).toBe(3);
    expect(moveReviewPosition(7, -1, 3, 9)).toBe(4);
  });

  test("clamps navigation to the game bounds", () => {
    expect(moveReviewPosition(0, -1, 1, 6)).toBe(0);
    expect(moveReviewPosition(6, 1, 1, 6)).toBe(6);
  });

  test("completes the current move when paging forward", () => {
    expect(moveReviewMovePosition(0, 1, 9)).toBe(3);
    expect(moveReviewMovePosition(1, 1, 9)).toBe(3);
    expect(moveReviewMovePosition(3, 1, 9)).toBe(6);
    expect(moveReviewMovePosition(4, 1, 9)).toBe(6);
  });

  test("undoes the current move when paging backward", () => {
    expect(moveReviewMovePosition(1, -1, 9)).toBe(0);
    expect(moveReviewMovePosition(3, -1, 9)).toBe(0);
    expect(moveReviewMovePosition(4, -1, 9)).toBe(3);
    expect(moveReviewMovePosition(6, -1, 9)).toBe(3);
  });

  test("only pages forward to an incomplete position at the end", () => {
    expect(moveReviewMovePosition(3, 1, 4)).toBe(4);
    expect(moveReviewMovePosition(4, 1, 4)).toBe(4);
    expect(moveReviewMovePosition(4, -1, 4)).toBe(3);
  });

  test("does not jump when the movement prompt is cancelled or blank", () => {
    expect(reviewMovementPosition(null)).toBeNull();
    expect(reviewMovementPosition("")).toBeNull();
    expect(reviewMovementPosition("   ")).toBeNull();
  });

  test("converts a movement number to its completed position", () => {
    expect(reviewMovementPosition("1")).toBe(0);
    expect(reviewMovementPosition("2")).toBe(3);
    expect(reviewMovementPosition("12")).toBe(33);
  });

  test("presents internal movement positions as one-based numbers", () => {
    expect(reviewMovementNumber(0)).toBe(1);
    expect(reviewMovementNumber(1)).toBe(1);
    expect(reviewMovementNumber(3)).toBe(2);
    expect(reviewMovementNumber(213)).toBe(72);
  });

  test("ignores invalid movement numbers", () => {
    expect(reviewMovementPosition("move 2")).toBeNull();
    expect(reviewMovementPosition("1.5")).toBeNull();
    expect(reviewMovementPosition("0")).toBeNull();
    expect(reviewMovementPosition("-1")).toBeNull();
  });
});
