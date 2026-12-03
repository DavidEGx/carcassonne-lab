import { describe, expect, test } from "vitest";
import { syntheticReplay } from "./syntheticReplay.fixture";
import { replayGame } from "./GameReplay";

function replayAt(position: number) {
  return replayGame({ ...syntheticReplay(), position }).game;
}

describe("unrealized scoring", () => {
  test("refreshes merged feature scores immediately after tile placement", () => {
    const beforePlacement = replayAt(63);
    const afterPlacement = replayAt(64);
    const afterScoring = replayAt(66);

    expect(beforePlacement.players.map((player) => player.totalScore)).toEqual([
      9, 22,
    ]);
    expect(afterPlacement.players.map((player) => player.totalScore)).toEqual([
      12, 27,
    ]);
    expect(afterScoring.players.map((player) => player.totalScore)).toEqual([
      12, 27,
    ]);
  });
});
