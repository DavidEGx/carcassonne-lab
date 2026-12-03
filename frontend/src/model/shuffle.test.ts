import { describe, expect, test } from "vitest";
import { shuffle } from "./shuffle";

describe("shuffle", () => {
  test("preserves every item without mutating the input", () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input, () => 0);

    expect(result).not.toBe(input);
    expect([...result].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  test("uses Fisher-Yates swaps", () => {
    const randomValues = [0.5, 0.25, 0.75];
    const result = shuffle([1, 2, 3, 4], () => {
      const value = randomValues.shift();
      if (value === undefined) throw new Error("Unexpected random call");
      return value;
    });

    expect(result).toEqual([4, 2, 1, 3]);
    expect(randomValues).toHaveLength(0);
  });
});
