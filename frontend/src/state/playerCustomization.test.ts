import { describe, expect, it } from "vitest";
import {
  playerNameError,
  updatePlayerSearchParams,
} from "./playerCustomization";

const players = [
  { name: "Ada", color: "red" },
  { name: "Grace", color: "blue" },
];

describe("player customization", () => {
  it("updates the selected player and preserves unrelated search parameters", () => {
    const params = updatePlayerSearchParams({
      color: "green",
      index: 1,
      name: "  Grace Hopper  ",
      players,
      searchParams: new URLSearchParams("panel=tiles&tournament=summer"),
    });

    expect(params.get("players")).toBe("Ada,Grace Hopper");
    expect(params.get("colors")).toBe("red,green");
    expect(params.get("panel")).toBe("tiles");
    expect(params.get("tournament")).toBe("summer");
  });

  it("stores an outfit without changing other players or reserving a second base color", () => {
    const params = updatePlayerSearchParams({
      color: "red.white",
      index: 0,
      name: "Ada",
      players,
      searchParams: new URLSearchParams(),
    });
    expect(params.get("colors")).toBe("red.white,blue");
    expect(() =>
      updatePlayerSearchParams({
        color: "red",
        index: 1,
        name: "Grace",
        players: [{ name: "Ada", color: "red.white" }, players[1]],
        searchParams: params,
      }),
    ).toThrow("That color is already in use");
  });

  it("rejects blank names, commas, and a color used by another player", () => {
    expect(playerNameError("   ")).toBe("Enter a player name");
    expect(playerNameError("Ada, Jr.")).toBe(
      "Player names cannot contain commas",
    );
    expect(() =>
      updatePlayerSearchParams({
        color: "red",
        index: 1,
        name: "Grace",
        players,
        searchParams: new URLSearchParams(),
      }),
    ).toThrow("That color is already in use");
  });
});
