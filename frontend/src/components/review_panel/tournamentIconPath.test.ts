import { describe, expect, test } from "vitest";
import { tournamentIconPath } from "./tournamentIconPath";

describe("tournamentIconPath", () => {
  test("builds a public URL from a tournament icon filename", () => {
    expect(tournamentIconPath("world cup.svg")).toBe(
      "/tournament-icons/world%20cup.svg",
    );
  });

  test("does not build a URL for a missing filename", () => {
    expect(tournamentIconPath(null)).toBeNull();
    expect(tournamentIconPath("  ")).toBeNull();
  });
});
