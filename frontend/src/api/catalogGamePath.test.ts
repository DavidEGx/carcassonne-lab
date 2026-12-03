import { describe, expect, test } from "vitest";
import { CatalogGame } from "@carcassonne-lab/shared";
import {
  getCatalogGamePath,
  getCatalogGameResolverPath,
} from "./catalogGamePath";

describe("getCatalogGamePath", () => {
  test("creates a reviewer path with player names", () => {
    const game: CatalogGame = {
      id: "1",
      bgaId: "921001",
      url: null,
      tournamentEditionId: "spain-league-2025-2026",
      tournamentId: "spain-league",
      tournamentName: "Carcassonne Spain League",
      tournamentEditionName: "2025/2026",
      tournamentStructureId: 1,
      tournamentStructureName: "Round 1",
      players: [
        {
          id: "p-alicia",
          bgaId: "p-alicia",
          name: "Alicia",
          elo: 1840,
          score: 91,
          rank: 1,
        },
        {
          id: "p-bruno",
          bgaId: "p-bruno",
          name: "Bruno",
          elo: 1765,
          score: 76,
          rank: 2,
        },
      ],
      startTimestamp: "2025-10-12T18:30:00.000Z",
      endTimestamp: "2025-10-12T19:08:00.000Z",
      replayAvailable: true,
      stackString: "abc",
      gameString: "",
      version: 0,
      position: 0,
    };

    expect(getCatalogGamePath(game)).toBe("/0/0/abc/?players=Alicia%2CBruno");
  });

  test("includes player colors when the catalog provides them", () => {
    const game: CatalogGame = {
      id: "1",
      bgaId: "921001",
      url: null,
      tournamentEditionId: null,
      tournamentId: null,
      tournamentName: null,
      tournamentEditionName: null,
      tournamentStructureId: null,
      tournamentStructureName: null,
      players: [
        {
          id: "p-alicia",
          bgaId: "p-alicia",
          color: "green",
          name: "Alicia",
          elo: 1840,
          score: 91,
          rank: 1,
        },
        {
          id: "p-bruno",
          bgaId: "p-bruno",
          color: "red",
          name: "Bruno",
          elo: 1765,
          score: 76,
          rank: 2,
        },
      ],
      startTimestamp: "2025-10-12T18:30:00.000Z",
      endTimestamp: "2025-10-12T19:08:00.000Z",
      replayAvailable: true,
      stackString: "abc",
      gameString: "",
      version: 0,
      position: 0,
    };

    expect(getCatalogGamePath(game)).toBe(
      "/0/0/abc/?players=Alicia%2CBruno&colors=green%2Cred",
    );
  });

  test("creates a lightweight catalog resolver path", () => {
    expect(getCatalogGameResolverPath({ id: "42" })).toBe("/catalog/42");
  });
});
