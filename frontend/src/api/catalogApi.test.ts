import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getTournamentNavigation,
  listPlayerSuggestions,
  searchGames,
} from "./catalogApi";

describe("getTournamentNavigation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("shares navigation and enriches search games", async () => {
    const navigation = {
      tournaments: [
        {
          editions: [
            {
              finishDate: "2026-12-31",
              id: "edition",
              name: "2026",
              rootStructureId: 58,
              startDate: "2026-01-01",
              structure: [
                {
                  children: [],
                  duelCount: 1,
                  gameCount: 1,
                  id: 58,
                  name: "Final",
                  navigationMode: "normal",
                },
              ],
              tournamentId: "tournament",
            },
          ],
          icon: null,
          id: "tournament",
          name: "World Championship",
          url: null,
        },
      ],
    };
    const searchResponse = {
      games: [
        {
          bgaId: "123",
          endTimestamp: null,
          id: "1",
          players: [],
          startTimestamp: "2026-01-01T12:00:00.000Z",
          tournamentEditionId: null,
          tournamentEditionName: null,
          tournamentId: null,
          tournamentName: null,
          tournamentStructureId: 58,
          tournamentStructureName: null,
          url: null,
        },
      ],
      page: 1,
      pageSize: 25,
      total: 1,
    };
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const data = url.includes("tournament-navigation")
        ? navigation
        : searchResponse;
      return Promise.resolve({
        json: () => Promise.resolve(data),
        ok: true,
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const [, firstSearch, secondSearch] = await Promise.all([
      getTournamentNavigation(),
      searchGames({
        page: 1,
        playerIds: ["BGA:p-alicia", "BGA:p-carmen"],
      }),
      searchGames({ page: 2 }),
    ]);

    expect(firstSearch.games[0]).toMatchObject({
      tournamentEditionId: "edition",
      tournamentEditionName: "2026",
      tournamentId: "tournament",
      tournamentName: "World Championship",
      tournamentStructureId: 58,
      tournamentStructureName: "Final",
    });
    expect(secondSearch.games[0]).toMatchObject(firstSearch.games[0]);
    const navigationRequests = fetchMock.mock.calls.filter(([url]) =>
      url.includes("tournament-navigation"),
    );
    expect(navigationRequests).toHaveLength(1);
    expect(navigationRequests[0][0]).not.toContain("/api/");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/games?playerIds=BGA%3Ap-alicia&playerIds=BGA%3Ap-carmen&page=1",
    );
  });

  test("passes an abort signal to player suggestion requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: () => Promise.resolve([]),
      ok: true,
    });
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    await listPlayerSuggestions("ali", controller.signal);

    expect(fetchMock).toHaveBeenCalledWith("/api/players?prefix=ali", {
      signal: controller.signal,
    });
  });
});
