import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Database from "better-sqlite3";
import { createBetterSqliteCatalogDb } from "../db/sqliteCatalogDb";
import { populateDb } from "./catalog.fixture";
import { createCatalogService } from "./catalogService";

describe("catalogService", () => {
  let db: Database.Database;
  let service: ReturnType<typeof createCatalogService>;
  const originalLogLevel = process.env.LOG_LEVEL;

  beforeEach(() => {
    db = new Database(":memory:");
    populateDb(db);
    service = createCatalogService(createBetterSqliteCatalogDb(db));
  });

  afterEach(() => {
    db.close();
    process.env.LOG_LEVEL = originalLogLevel;
    vi.restoreAllMocks();
  });

  test("returns recent games for an empty search", async () => {
    const response = await service.searchGames({});

    expect(response.total).toBeGreaterThan(0);
    expect(response.games[0].id).toBe("5");
    expect(response.games[0]).not.toHaveProperty("stackString");
    expect(response.games[0]).not.toHaveProperty("gameString");
    expect(response.games[0]).not.toHaveProperty("version");
    expect(response.games[0]).not.toHaveProperty("replayAvailable");
    expect(response.games[0].players.map((player) => player.elo)).toEqual([
      711, 636,
    ]);
  });

  test("filters by exact game id", async () => {
    const response = await service.searchGames({ gameId: "BGA-921001" });

    expect(response.games.map((game) => game.id)).toEqual(["1"]);
    expect(
      response.games[0].players.map(({ name, rank, score }) => ({
        name,
        rank,
        score,
      })),
    ).toEqual([
      { name: "Alicia M.", rank: 1, score: 91 },
      { name: "Bruno", rank: 2, score: 76 },
    ]);
  });

  test("filters by internal game id", async () => {
    const response = await service.searchGames({ gameId: "1" });

    expect(response.games.map((game) => game.id)).toEqual(["1"]);
  });

  test("caps requested page size", async () => {
    const response = await service.searchGames({ pageSize: 500 });

    expect(response.pageSize).toBe(100);
  });

  test("logs SQL queries when debug logging is enabled", async () => {
    process.env.LOG_LEVEL = "debug";
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    service = createCatalogService(createBetterSqliteCatalogDb(db));

    await service.searchGames({ gameId: "BGA-921001" });

    expect(debug).toHaveBeenCalled();
    const queries = debug.mock.calls.map(([entry]) =>
      JSON.parse(String(entry)),
    );
    expect(queries[0]).toMatchObject({
      driver: "sqlite",
      method: expect.any(String),
      sql: expect.any(String),
    });
    expect(queries[0].sql).toContain("SELECT count(*) AS count");
    expect(queries[0].sql).not.toContain("tournament_games");
    expect(queries[0].sql).toContain("(g.id = :gameId OR g.bga_id = :gameId)");
    expect(queries[0].sql).not.toContain("tournament_game_context");
    expect(queries[0].sql).not.toContain("CAST(g.id AS TEXT)");
    expect(queries[0].sql).not.toContain("lower(g.bga_id)");
    expect(queries[0].sql).not.toContain("DISTINCT");
    expect(queries[1].sql).toContain("LEFT JOIN tournament_games");
    expect(queries[1].sql).not.toContain("JOIN tournament_structure");
    expect(queries[1].sql).not.toContain("JOIN tournament_editions");
    expect(queries[1].sql).not.toContain("JOIN tournaments");
    expect(queries[1].sql).not.toContain("GROUP BY");
  });

  test("filters games involving one selected player", async () => {
    const response = await service.searchGames({
      playerIds: ["BGA:p-carmen"],
      minElo: 600,
    });

    expect(response.games.map((game) => game.id)).toEqual(["5", "3", "2"]);
  });

  test("filters games where two selected players faced each other", async () => {
    const response = await service.searchGames({
      playerIds: ["BGA:p-alicia", "BGA:p-carmen"],
    });

    expect(response.games.map((game) => game.id)).toEqual(["3"]);
  });

  test("filters games involving any two from a larger player selection", async () => {
    const response = await service.searchGames({
      playerIds: ["BGA:p-alicia", "BGA:p-bruno", "BGA:p-carmen"],
    });

    expect(response.games.map((game) => game.id)).toEqual(["3", "1"]);
  });

  test("returns tournament icons and links", async () => {
    db.prepare("UPDATE tournaments SET icon = ?, url = ? WHERE id = ?").run(
      "spain-league.svg",
      "https://tournaments.example/spain-league",
      "spain-league",
    );

    await expect(service.listTournaments()).resolves.toContainEqual({
      id: "spain-league",
      icon: "spain-league.svg",
      name: "Carcassonne Spain League",
      url: "https://tournaments.example/spain-league",
    });
  });

  test("orders tournaments alphabetically regardless of case", async () => {
    db.prepare("INSERT INTO tournaments (id, name) VALUES (?, ?)").run(
      "alpha-cup",
      "alpha cup",
    );

    const tournaments = await service.listTournaments();

    expect(tournaments.map(({ name }) => name)).toEqual([
      "alpha cup",
      "Carcassonne Spain League",
      "Carcassonne World Cup",
    ]);
  });

  test("refreshes and reads all tournament navigation with one SQL query", async () => {
    process.env.LOG_LEVEL = "debug";
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    service = createCatalogService(createBetterSqliteCatalogDb(db));

    await service.refreshTournamentNavigationCache();
    const refreshQueries = debug.mock.calls.map(([entry]) =>
      JSON.parse(String(entry)),
    );
    expect(
      refreshQueries.every(({ sql }) => !sql.includes("WITH RECURSIVE")),
    ).toBe(true);
    debug.mockClear();

    const navigation = await service.getTournamentNavigation();

    expect(navigation.tournaments).toHaveLength(2);
    const tournament = navigation.tournaments.find(
      (candidate) => candidate.id === "spain-league",
    );
    expect(tournament?.editions[0]).toMatchObject({
      id: "spain-league-2025-2026",
      structure: [
        expect.objectContaining({
          id: 1,
          children: [
            expect.objectContaining({ gameCount: 2, duelCount: 2, id: 2 }),
            expect.objectContaining({ gameCount: 1, duelCount: 1, id: 3 }),
          ],
        }),
      ],
    });
    expect(debug).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(debug.mock.calls[0][0]))).toMatchObject({
      method: "get",
      params: ["tournament-navigation:v1"],
      sql: "SELECT data FROM cache WHERE type = ?",
    });
  });

  test("fails clearly when the tournament navigation cache is missing", async () => {
    await expect(service.getTournamentNavigation()).rejects.toThrow(
      "Tournament navigation cache is missing",
    );
  });

  test("returns tournament game links in game responses", async () => {
    const url = "https://tournaments.example/games/final-1";
    db.prepare("UPDATE tournament_games SET url = ? WHERE game_id = ?").run(
      url,
      1,
    );

    const searchResponse = await service.searchGames({ gameId: "921001" });
    const detailResponse = await service.getGame("1");
    const structureGames = await service.listEditionTournamentStructureGames(
      "spain-league-2025-2026",
      2,
    );

    expect(searchResponse.games[0].url).toBe(url);
    expect(detailResponse?.url).toBe(url);
    expect(structureGames[0].url).toBe(url);
  });

  test("returns an edition's nested structure in sibling order", async () => {
    await expect(
      service.listEditionTournamentStructure("spain-league-2025-2026"),
    ).resolves.toEqual([
      {
        id: 1,
        name: "League phase",
        navigationMode: "normal",
        gameCount: 0,
        duelCount: 0,
        children: [
          {
            id: 2,
            name: "Round 1",
            navigationMode: "normal",
            gameCount: 2,
            duelCount: 2,
            children: [],
          },
          {
            id: 3,
            name: "Round 2",
            navigationMode: "normal",
            gameCount: 1,
            duelCount: 1,
            children: [],
          },
        ],
      },
    ]);
  });

  test("refreshes navigation on a serving schema without team match columns", async () => {
    db.exec(`
      ALTER TABLE tournament_structure DROP COLUMN team1_name;
      ALTER TABLE tournament_structure DROP COLUMN team2_name;
      ALTER TABLE tournament_structure DROP COLUMN team1_duel_wins;
      ALTER TABLE tournament_structure DROP COLUMN team2_duel_wins;
    `);

    const navigation = await service.refreshTournamentNavigationCache();
    expect(navigation.tournaments.length).toBeGreaterThan(0);
    await expect(service.getTournamentNavigation()).resolves.toEqual(
      navigation,
    );
  });

  test("omits hidden tournament editions", async () => {
    db.prepare("UPDATE tournament_editions SET show = 0 WHERE id = ?").run(
      "spain-league-2024-2025",
    );

    const editions = await service.listTournamentEditions("spain-league");

    expect(editions.map((edition) => edition.id)).toEqual([
      "spain-league-2025-2026",
    ]);
    await expect(
      service.listEditionTournamentStructure("spain-league-2024-2025"),
    ).resolves.toEqual([]);
    await expect(
      service.listEditionTournamentStructureGames("spain-league-2024-2025", 5),
    ).resolves.toEqual([]);
  });

  test("returns navigation modes and omits hidden structure subtrees", async () => {
    db.prepare(
      "UPDATE tournament_structure SET navigation_mode = 'flatten' WHERE id = 1",
    ).run();
    db.prepare("UPDATE tournament_structure SET show = 0 WHERE id = 3").run();

    await expect(
      service.listEditionTournamentStructure("spain-league-2025-2026"),
    ).resolves.toEqual([
      {
        id: 1,
        name: "League phase",
        navigationMode: "flatten",
        gameCount: 0,
        duelCount: 0,
        children: [
          {
            id: 2,
            name: "Round 1",
            navigationMode: "normal",
            gameCount: 2,
            duelCount: 2,
            children: [],
          },
        ],
      },
    ]);

    db.prepare("UPDATE tournament_structure SET show = 0 WHERE id = 1").run();

    await expect(
      service.listEditionTournamentStructure("spain-league-2025-2026"),
    ).resolves.toEqual([]);
    await expect(
      service.listEditionTournamentStructureGames("spain-league-2025-2026", 2),
    ).resolves.toHaveLength(2);
  });

  test("counts repeat games between the same players as one duel", async () => {
    const returnGameId = insertCatalogGame(db, {
      bgaId: "round-one-return",
      startTimestamp: "2025-10-14T20:00:00.000Z",
      tournamentStructureId: 2,
    });
    insertGamePlayer(db, returnGameId, 0, "p-bruno", "Bruno", 1765);
    insertGamePlayer(db, returnGameId, 1, "p-alicia", "Alicia", 1840);

    const structure = await service.listEditionTournamentStructure(
      "spain-league-2025-2026",
    );

    expect(structure[0].children[0]).toMatchObject({
      gameCount: 3,
      duelCount: 2,
    });
  });

  test("lists games belonging to one structure node", async () => {
    const tournamentGame = db
      .prepare("SELECT id FROM tournament_games WHERE game_id = 1")
      .get() as { id: number };
    const gamePlayers = db
      .prepare(
        "SELECT id FROM game_players WHERE game_id = 1 ORDER BY player_order",
      )
      .all() as { id: number }[];
    db.prepare(
      "DELETE FROM tournament_game_players WHERE tournament_game_id = ?",
    ).run(tournamentGame.id);
    const insertTournamentGamePlayer = db.prepare(`
      INSERT INTO tournament_game_players (
        tournament_game_id,
        game_player_id,
        ord
      )
      VALUES (?, ?, ?)
    `);
    insertTournamentGamePlayer.run(tournamentGame.id, gamePlayers[1].id, 1);
    insertTournamentGamePlayer.run(tournamentGame.id, gamePlayers[0].id, 2);

    const games = await service.listEditionTournamentStructureGames(
      "spain-league-2025-2026",
      2,
    );

    expect(games.map((game) => game.id)).toEqual(["1", "2"]);
    expect(games[0].players.map((player) => player.name)).toEqual([
      "Bruno",
      "Alicia M.",
    ]);
    expect(games[0]).not.toHaveProperty("tournamentName");
    expect(games[0]).not.toHaveProperty("tournamentEditionName");
    expect(games[0]).not.toHaveProperty("tournamentStructureName");
  });

  test("orders structure games by ord with tournament_games id breaking ties", async () => {
    db.prepare(
      `
        DELETE FROM tournament_game_players
        WHERE tournament_game_id IN (
          SELECT id FROM tournament_games WHERE game_id IN (?, ?)
        )
      `,
    ).run(1, 2);
    db.prepare("DELETE FROM tournament_games WHERE game_id IN (?, ?)").run(
      1,
      2,
    );
    const insertTournamentGame = db.prepare(`
      INSERT INTO tournament_games (tournament_structure_id, game_id)
      VALUES (?, ?)
    `);
    const secondGameTournamentId = Number(
      insertTournamentGame.run(2, 2).lastInsertRowid,
    );
    const firstGameTournamentId = Number(
      insertTournamentGame.run(2, 1).lastInsertRowid,
    );
    insertTournamentPlayersFromGame(db, secondGameTournamentId, 2);
    insertTournamentPlayersFromGame(db, firstGameTournamentId, 1);

    const games = await service.listEditionTournamentStructureGames(
      "spain-league-2025-2026",
      2,
    );

    expect(games.map((game) => game.id)).toEqual(["2", "1"]);

    db.prepare("UPDATE tournament_games SET ord = 2 WHERE game_id = 2").run();
    const reordered = await service.listEditionTournamentStructureGames(
      "spain-league-2025-2026",
      2,
    );
    expect(reordered.map((game) => game.id)).toEqual(["1", "2"]);
  });

  test("lists structure games directly through the requested edition", async () => {
    process.env.LOG_LEVEL = "debug";
    const debug = vi.spyOn(console, "debug").mockImplementation(() => {});
    service = createCatalogService(createBetterSqliteCatalogDb(db));

    await service.listEditionTournamentStructureGames(
      "spain-league-2025-2026",
      2,
    );

    const gameQuery = JSON.parse(String(debug.mock.calls[0][0]));
    expect(debug).toHaveBeenCalledTimes(1);
    expect(gameQuery.params).toEqual([2, "spain-league-2025-2026"]);
    expect(gameQuery.sql).not.toContain("WITH RECURSIVE");
    expect(gameQuery.sql).toContain("FROM tournament_games");
    expect(gameQuery.sql).toContain("JOIN tournament_structure");
    expect(gameQuery.sql).toContain("JOIN tournament_editions");
    expect(gameQuery.sql).toContain("JOIN tournament_game_players");
    expect(gameQuery.sql).toContain("ORDER BY tg.ord, tg.id, tgp.ord");
  });

  test("suggests distinct player names by starting letters", async () => {
    await expect(service.listPlayerSuggestions("ALI")).resolves.toEqual([
      { id: "BGA:p-alicia", name: "Alicia M." },
    ]);
  });

  test("does not suggest players for an empty prefix", async () => {
    await expect(service.listPlayerSuggestions("")).resolves.toEqual([]);
  });

  test("search excludes hidden games", async () => {
    const hiddenGameId = insertCatalogGame(db, {
      bgaId: "hidden",
      show: 0,
      startTimestamp: "2026-04-01T10:00:00.000Z",
    });
    insertGamePlayer(db, hiddenGameId, 0, "p-one", "One", 1800);
    insertGamePlayer(db, hiddenGameId, 1, "p-two", "Two", null);

    const nonBgaGameId = insertCatalogGame(db, {
      bgaId: null,
      show: 1,
      startTimestamp: "2026-04-02T10:00:00.000Z",
    });
    insertGamePlayer(db, nonBgaGameId, 0, null, "Local One", null);
    insertGamePlayer(db, nonBgaGameId, 1, null, "Local Two", null);

    const response = await service.searchGames({});
    const gameIds = response.games.map((game) => game.id);

    expect(gameIds).toContain(String(nonBgaGameId));
    expect(gameIds).not.toContain(String(hiddenGameId));
  });
});

function insertCatalogGame(
  db: Database.Database,
  game: {
    bgaId: string | null;
    show?: number;
    startTimestamp: string;
    tournamentStructureId?: number;
  },
) {
  const result = db
    .prepare(
      `
        INSERT INTO games (
          show,
          bga_id,
          start_timestamp,
          bga_metadata_fetched_at,
          bga_status
        )
        VALUES (?, ?, ?, ?, ?)
      `,
    )
    .run(
      game.show ?? 1,
      game.bgaId,
      game.startTimestamp,
      game.startTimestamp,
      "metadata_only",
    );

  const gameId = Number(result.lastInsertRowid);
  if (game.tournamentStructureId !== undefined) {
    db.prepare(
      `
        INSERT INTO tournament_games (tournament_structure_id, game_id)
        VALUES (?, ?)
      `,
    ).run(game.tournamentStructureId, gameId);
  }

  return gameId;
}

function insertGamePlayer(
  db: Database.Database,
  gameId: number,
  playerOrder: number,
  bgaId: string | null,
  name: string,
  elo: number | null,
) {
  const playerId = bgaId
    ? `BGA:${bgaId}`
    : `IRL:${
        (
          db
            .prepare(
              `
                SELECT coalesce(max(CAST(substr(id, 5) AS INTEGER)), 0) + 1 AS id
                FROM players
                WHERE id LIKE 'IRL:%'
              `,
            )
            .get() as { id: number }
        ).id
      }`;
  db.prepare(
    `
      INSERT INTO players (id, name, bga_id, bga_name, real_name)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `,
  ).run(
    playerId,
    name,
    bgaId,
    bgaId === null ? null : name,
    bgaId === null ? name : null,
  );

  db.prepare(
    `
      INSERT INTO game_players (
        game_id,
        player_id,
        player_order,
        bga_elo_after
      )
      VALUES (?, ?, ?, ?)
    `,
  ).run(gameId, playerId, playerOrder, elo);
}

function insertTournamentPlayersFromGame(
  db: Database.Database,
  tournamentGameId: number,
  gameId: number,
) {
  const gamePlayers = db
    .prepare(
      "SELECT id FROM game_players WHERE game_id = ? ORDER BY player_order",
    )
    .all(gameId) as { id: number }[];
  const insertTournamentGamePlayer = db.prepare(`
    INSERT INTO tournament_game_players (
      tournament_game_id,
      game_player_id,
      ord
    )
    VALUES (?, ?, ?)
  `);
  gamePlayers.forEach((player, index) => {
    insertTournamentGamePlayer.run(tournamentGameId, player.id, index + 1);
  });
}
