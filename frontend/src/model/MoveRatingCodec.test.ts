import { expect, test } from "vitest";
import { decodeMoveRatings, encodeMoveRatings } from "./MoveRatingCodec";

test("encodes sparse ratings with a format prefix and split long gaps", () => {
  const ratings = { 59: "questionable", 63: "terrible" } as const;
  expect(encodeMoveRatings(ratings, 71)).toBe("A_kCXA");
  expect(decodeMoveRatings("A_kCXA", 71)).toEqual(ratings);
});

test("round trips every rating and dense games", () => {
  const values = ["terrible", "bad", "questionable", "great"] as const;
  const ratings = Object.fromEntries(
    Array.from({ length: 71 }, (_, i) => [i, values[i % 4]]),
  );
  const encoded = encodeMoveRatings(ratings, 71);
  expect(encoded).toHaveLength(72);
  expect(decodeMoveRatings(encoded, 71)).toEqual(ratings);
});

test("omits empty ratings and ignores invalid indices", () => {
  expect(encodeMoveRatings({}, 71)).toBe("");
  expect(encodeMoveRatings({ [-1]: "bad", 71: "great", 0: "bad" }, 71)).toBe(
    "AB",
  );
  expect(decodeMoveRatings("AVA", 2)).toEqual({ 1: "terrible" });
});

test("rejects unknown formats, reserved characters, invalid characters and overflow", () => {
  for (const encoded of ["", "BA", "AE", "A!", "A_A", "AAA"]) {
    expect(decodeMoveRatings(encoded, 1)).toEqual({});
  }
});
