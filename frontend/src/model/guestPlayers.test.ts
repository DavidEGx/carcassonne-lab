import { describe, expect, test } from "vitest";
import {
  chooseGuestPlayerNames,
  GUEST_PLAYER_NAMES,
  newGamePlayerSearch,
} from "./guestPlayers";

describe("guest players", () => {
  test("uses a varied ASCII-only name pool", () => {
    expect(GUEST_PLAYER_NAMES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(GUEST_PLAYER_NAMES).size).toBe(GUEST_PLAYER_NAMES.length);
    expect(GUEST_PLAYER_NAMES.every((name) => /^[A-Za-z]+$/.test(name))).toBe(
      true,
    );
  });

  test("always chooses two distinct names", () => {
    expect(chooseGuestPlayerNames(() => 0)).toEqual([
      GUEST_PLAYER_NAMES[0],
      GUEST_PLAYER_NAMES[1],
    ]);
    expect(chooseGuestPlayerNames(() => 0.999999)).toEqual([
      GUEST_PLAYER_NAMES[GUEST_PLAYER_NAMES.length - 1],
      GUEST_PLAYER_NAMES[GUEST_PLAYER_NAMES.length - 2],
    ]);
  });

  test("puts chosen names and colors in the URL while retaining other state", () => {
    const search = newGamePlayerSearch(
      ["JohnDoe", "JaneDoe"],
      ["red", "blue"],
      "?panel=lines&players=Old%2CNames",
    );

    expect(new URLSearchParams(search)).toEqual(
      new URLSearchParams(
        "panel=lines&players=JohnDoe%2CJaneDoe&colors=red%2Cblue",
      ),
    );
  });
});
