import { describe, expect, test } from "vitest";
import type { CatalogGameSummary } from "@carcassonne-lab/shared";
import {
  groupCatalogGamesByDuel,
  summarizeCatalogGameDuel,
} from "./catalogGameGroups";

function game(
  id: string,
  players: Array<{
    bgaId: string;
    name: string;
    rank?: number;
    score?: number;
  }>,
  startTimestamp = "2026-07-20T18:00:00.000Z",
): CatalogGameSummary {
  return {
    id,
    bgaId: id,
    url: null,
    tournamentEditionId: "edition",
    tournamentId: "tournament",
    tournamentName: "Tournament",
    tournamentEditionName: "2026",
    tournamentStructureId: 1,
    tournamentStructureName: "Round 1",
    players: players.map((player) => ({
      ...player,
      id: player.bgaId,
      elo: 500,
      score: player.score ?? 80,
      rank: player.rank ?? 1,
    })),
    startTimestamp,
    endTimestamp: "2026-07-20T19:00:00.000Z",
  };
}

describe("groupCatalogGamesByDuel", () => {
  test("groups the same players even when their order changes", () => {
    const first = game("1", [
      { bgaId: "alicia", name: "Alicia" },
      { bgaId: "bruno", name: "Bruno" },
    ]);
    const returnGame = game(
      "2",
      [
        { bgaId: "bruno", name: "Bruno" },
        { bgaId: "alicia", name: "Alicia" },
      ],
      "2026-07-20T19:00:00.000Z",
    );

    const groups = groupCatalogGamesByDuel([first, returnGame]);

    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("alicia\u001fbruno");
    expect(groups[0].games).toEqual([first, returnGame]);
    expect(groups[0].players.map((player) => player.name)).toEqual([
      "Alicia",
      "Bruno",
    ]);
  });

  test("uses first-game player order with latest Elo and totals game wins", () => {
    const openingGame = game(
      "1",
      [
        { bgaId: "alicia", name: "Alicia", rank: 1, score: 100 },
        { bgaId: "bruno", name: "Bruno", rank: 2, score: 80 },
      ],
      "2026-07-20T18:00:00.000Z",
    );
    const finalGame = game(
      "2",
      [
        { bgaId: "bruno", name: "Bruno", rank: 1, score: 95 },
        { bgaId: "alicia", name: "Alicia", rank: 2, score: 90 },
      ],
      "2026-07-20T19:00:00.000Z",
    );
    finalGame.players[0].elo = 620;
    finalGame.players[1].elo = 610;

    const [duel] = groupCatalogGamesByDuel([finalGame, openingGame]);

    expect(duel.games.map((candidate) => candidate.id)).toEqual(["1", "2"]);
    expect(summarizeCatalogGameDuel(duel)).toEqual([
      { player: finalGame.players[1], wins: 1 },
      { player: finalGame.players[0], wins: 1 },
    ]);
  });

  test("keeps different matchups in first-appearance order", () => {
    const first = game("1", [
      { bgaId: "alicia", name: "Alicia" },
      { bgaId: "bruno", name: "Bruno" },
    ]);
    const second = game("2", [
      { bgaId: "carmen", name: "Carmen" },
      { bgaId: "diego", name: "Diego" },
    ]);

    expect(
      groupCatalogGamesByDuel([first, second]).map((group) => group.games),
    ).toEqual([[first], [second]]);
  });
});
