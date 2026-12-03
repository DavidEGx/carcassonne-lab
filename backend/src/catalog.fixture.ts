import { type Database as DatabaseType } from "better-sqlite3";
import {
  CatalogGame,
  Tournament,
  TournamentEdition,
} from "@carcassonne-lab/shared";
import { migrate } from "../db/migrate";

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const TILE_TYPE_BASE = 24;

function encodeTileTypes(tileTypes: number[]) {
  let numberB10 = BigInt(0);

  for (const tileType of tileTypes) {
    numberB10 = numberB10 * BigInt(TILE_TYPE_BASE) + BigInt(tileType - 1);
  }

  let numberB8 = numberB10.toString(8);
  if (numberB8.length % 2) numberB8 = `0${numberB8}`;

  let numberB64 = "";
  for (let i = 0; i < numberB8.length; i += 2) {
    const idx = parseInt(numberB8.substring(i, i + 2), 8);
    numberB64 += BASE64_ALPHABET[idx];
  }

  return numberB64;
}

function tileTypesById() {
  return [
    1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 10, 10, 11, 11,
    11, 11, 11, 12, 12, 12, 13, 13, 13, 14, 14, 14, 15, 15, 15, 15, 16, 16, 16,
    16, 16, 16, 16, 16, 17, 17, 17, 17, 17, 17, 17, 17, 17, 18, 18, 18, 18, 19,
    20, 20, 20, 20, 21, 21, 22, 23, 23, 23, 24,
  ];
}

function startingStackString() {
  const types = tileTypesById();
  const startingTileIndex = 35;
  const startingType = types[startingTileIndex];
  const orderedTypes = [
    startingType,
    ...types.slice(0, startingTileIndex),
    ...types.slice(startingTileIndex + 1),
  ];

  return encodeTileTypes(orderedTypes);
}

const replayPayload = {
  replayAvailable: true,
  version: 0,
  position: 0,
  stackString: startingStackString(),
  gameString: "",
};

const catalogTournaments: Tournament[] = [
  {
    id: "spain-league",
    icon: null,
    name: "Carcassonne Spain League",
    url: null,
  },
  {
    id: "world-cup",
    icon: null,
    name: "Carcassonne World Cup",
    url: null,
  },
];

const catalogTournamentEditions: TournamentEdition[] = [
  {
    id: "spain-league-2025-2026",
    name: "2025/2026",
    tournamentId: "spain-league",
    startDate: "2025-10-01",
    finishDate: "2026-05-31",
    rootStructureId: 1,
  },
  {
    id: "spain-league-2024-2025",
    name: "2024/2025",
    tournamentId: "spain-league",
    startDate: "2024-10-01",
    finishDate: "2025-05-31",
    rootStructureId: 4,
  },
  {
    id: "world-cup-2026",
    name: "2026",
    tournamentId: "world-cup",
    startDate: "2026-03-01",
    finishDate: "2026-03-20",
    rootStructureId: 6,
  },
];

const catalogTournamentStructure = [
  {
    id: 1,
    editionId: "spain-league-2025-2026",
    name: "League phase",
    parentId: null,
    ord: 1,
  },
  {
    id: 2,
    editionId: "spain-league-2025-2026",
    name: "Round 1",
    parentId: 1,
    ord: 1,
  },
  {
    id: 3,
    editionId: "spain-league-2025-2026",
    name: "Round 2",
    parentId: 1,
    ord: 2,
  },
  {
    id: 4,
    editionId: "spain-league-2024-2025",
    name: "Playoffs",
    parentId: null,
    ord: 2,
  },
  {
    id: 5,
    editionId: "spain-league-2024-2025",
    name: "Final",
    parentId: 4,
    ord: 1,
  },
  {
    id: 6,
    editionId: "world-cup-2026",
    name: "Knockout stage",
    parentId: null,
    ord: 3,
  },
  {
    id: 7,
    editionId: "world-cup-2026",
    name: "Quarterfinal",
    parentId: 6,
    ord: 1,
  },
];

type CatalogGameSeed = Omit<CatalogGame, "id">;

const catalogGames: CatalogGameSeed[] = [
  {
    ...replayPayload,
    bgaId: "921001",
    url: null,
    tournamentId: "spain-league",
    tournamentName: "Carcassonne Spain League",
    tournamentEditionId: "spain-league-2025-2026",
    tournamentEditionName: "2025/2026",
    tournamentStructureId: 2,
    tournamentStructureName: "Round 1",
    players: [
      {
        id: "BGA:p-alicia",
        bgaId: "p-alicia",
        name: "Alicia",
        elo: 1840,
        score: 91,
        rank: 1,
      },
      {
        id: "BGA:p-bruno",
        bgaId: "p-bruno",
        name: "Bruno",
        elo: 1765,
        score: 76,
        rank: 2,
      },
    ],
    startTimestamp: "2025-10-12T18:30:00.000Z",
    endTimestamp: "2025-10-12T19:08:00.000Z",
  },
  {
    ...replayPayload,
    bgaId: "921044",
    url: null,
    tournamentId: "spain-league",
    tournamentName: "Carcassonne Spain League",
    tournamentEditionId: "spain-league-2025-2026",
    tournamentEditionName: "2025/2026",
    tournamentStructureId: 2,
    tournamentStructureName: "Round 1",
    players: [
      {
        id: "BGA:p-carmen",
        bgaId: "p-carmen",
        name: "Carmen",
        elo: 1912,
        score: 83,
        rank: 2,
      },
      {
        id: "BGA:p-diego",
        bgaId: "p-diego",
        name: "Diego",
        elo: 1888,
        score: 96,
        rank: 1,
      },
    ],
    startTimestamp: "2025-10-13T20:15:00.000Z",
    endTimestamp: "2025-10-13T20:57:00.000Z",
  },
  {
    ...replayPayload,
    bgaId: "922110",
    url: null,
    tournamentId: "spain-league",
    tournamentName: "Carcassonne Spain League",
    tournamentEditionId: "spain-league-2025-2026",
    tournamentEditionName: "2025/2026",
    tournamentStructureId: 3,
    tournamentStructureName: "Round 2",
    players: [
      {
        id: "BGA:p-alicia",
        bgaId: "p-alicia",
        name: "Alicia M.",
        elo: 1864,
        score: 101,
        rank: 1,
      },
      {
        id: "BGA:p-carmen",
        bgaId: "p-carmen",
        name: "Carmen",
        elo: 1920,
        score: 95,
        rank: 2,
      },
    ],
    startTimestamp: "2025-11-04T19:00:00.000Z",
    endTimestamp: "2025-11-04T19:41:00.000Z",
  },
  {
    ...replayPayload,
    bgaId: "818320",
    url: null,
    tournamentId: "spain-league",
    tournamentName: "Carcassonne Spain League",
    tournamentEditionId: "spain-league-2024-2025",
    tournamentEditionName: "2024/2025",
    tournamentStructureId: 5,
    tournamentStructureName: "Final",
    players: [
      {
        id: "BGA:p-bruno",
        bgaId: "p-bruno",
        name: "Bruno",
        elo: 1802,
        score: 72,
        rank: 2,
      },
      {
        id: "BGA:p-elena",
        bgaId: "p-elena",
        name: "Elena",
        elo: 1944,
        score: 88,
        rank: 1,
      },
    ],
    startTimestamp: "2025-05-18T17:00:00.000Z",
    endTimestamp: "2025-05-18T17:49:00.000Z",
  },
  {
    ...replayPayload,
    bgaId: "990012",
    url: null,
    tournamentId: "world-cup",
    tournamentName: "Carcassonne World Cup",
    tournamentEditionId: "world-cup-2026",
    tournamentEditionName: "2026",
    tournamentStructureId: 7,
    tournamentStructureName: "Quarterfinal",
    players: [
      {
        id: "BGA:p-felix",
        bgaId: "p-felix",
        name: "Felix",
        elo: 2011,
        score: null,
        rank: null,
      },
      {
        id: "BGA:p-carmen",
        bgaId: "p-carmen",
        name: "Carmen R.",
        elo: 1936,
        score: null,
        rank: null,
      },
    ],
    startTimestamp: "2026-03-11T21:10:00.000Z",
    endTimestamp: null,
  },
  {
    ...replayPayload,
    bgaId: "777331",
    url: null,
    tournamentId: null,
    tournamentName: null,
    tournamentEditionId: null,
    tournamentEditionName: null,
    tournamentStructureId: null,
    tournamentStructureName: null,
    players: [
      {
        id: "BGA:p-alicia",
        bgaId: "p-alicia",
        name: "Alicia",
        elo: 1782,
        score: 82,
        rank: 2,
      },
      {
        id: "BGA:p-diego",
        bgaId: "p-diego",
        name: "Diego",
        elo: 1810,
        score: 89,
        rank: 1,
      },
    ],
    startTimestamp: "2025-08-22T16:45:00.000Z",
    endTimestamp: "2025-08-22T17:19:00.000Z",
  },
];

// Synthetic, in-memory catalog used by the API tests.
export function populateDb(db: DatabaseType) {
  migrate(db);

  const upsertTournament = db.prepare(`
    INSERT INTO tournaments (id, name)
    VALUES (:id, :name)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name
  `);

  const upsertEdition = db.prepare(`
    INSERT INTO tournament_editions (
      id,
      tournament_id,
      name,
      start_date,
      finish_date,
      show
    )
    VALUES (
      :id,
      :tournamentId,
      :name,
      :startDate,
      :finishDate,
      1
    )
    ON CONFLICT(id) DO UPDATE SET
      tournament_id = excluded.tournament_id,
      name = excluded.name,
      start_date = excluded.start_date,
      finish_date = excluded.finish_date,
      show = excluded.show
  `);

  const upsertTournamentStructure = db.prepare(`
    INSERT INTO tournament_structure (
      id,
      name,
      edition_id,
      parent_id,
      ord,
      show,
      navigation_mode
    )
    VALUES (:id, :name, :editionId, :parentId, :ord, 1, 'normal')
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      edition_id = excluded.edition_id,
      parent_id = excluded.parent_id,
      ord = excluded.ord,
      show = excluded.show,
      navigation_mode = excluded.navigation_mode
  `);

  const upsertGame = db.prepare(`
    INSERT INTO games (
      show,
      bga_id,
      start_timestamp,
      end_timestamp,
      conceded,
      bga_is_ranked,
      bga_normal_end,
      bga_metadata_fetched_at,
      bga_full_fetched_at,
      bga_full_imported_at,
      bga_status,
      stack_string,
      game_string,
      version
    )
    VALUES (
      1,
      :bgaId,
      :startTimestamp,
      :endTimestamp,
      :conceded,
      :bgaIsRanked,
      :bgaNormalEnd,
      :bgaMetadataFetchedAt,
      :bgaFullFetchedAt,
      :bgaFullImportedAt,
      :bgaStatus,
      :stackString,
      :gameString,
      :version
    )
    ON CONFLICT(bga_id) WHERE bga_id IS NOT NULL DO UPDATE SET
      show = excluded.show,
      start_timestamp = excluded.start_timestamp,
      end_timestamp = excluded.end_timestamp,
      conceded = excluded.conceded,
      bga_is_ranked = excluded.bga_is_ranked,
      bga_normal_end = excluded.bga_normal_end,
      bga_metadata_fetched_at = excluded.bga_metadata_fetched_at,
      bga_full_fetched_at = excluded.bga_full_fetched_at,
      bga_full_imported_at = excluded.bga_full_imported_at,
      bga_status = excluded.bga_status,
      stack_string = excluded.stack_string,
      game_string = excluded.game_string,
      version = excluded.version
  `);

  const updateTournamentGame = db.prepare(`
    UPDATE tournament_games
    SET tournament_structure_id = ?
    WHERE game_id = ?
  `);
  const insertTournamentGame = db.prepare(`
    INSERT INTO tournament_games (tournament_structure_id, game_id)
    VALUES (?, ?)
  `);
  const findTournamentGame = db.prepare(`
    SELECT id
    FROM tournament_games
    WHERE game_id = ?
    ORDER BY id
    LIMIT 1
  `);
  const deleteTournamentGamePlayers = db.prepare(`
    DELETE FROM tournament_game_players
    WHERE tournament_game_id IN (
      SELECT id
      FROM tournament_games
      WHERE game_id = ?
    )
  `);
  const insertTournamentGamePlayer = db.prepare(`
    INSERT INTO tournament_game_players (
      tournament_game_id,
      game_player_id,
      ord
    )
    VALUES (?, ?, ?)
  `);

  const deleteGamePlayers = db.prepare(
    "DELETE FROM game_players WHERE game_id = ?",
  );

  const upsertPlayer = db.prepare(`
    INSERT INTO players (id, name, bga_id, bga_name)
    VALUES (:id, :name, :bgaId, :name)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      bga_id = excluded.bga_id,
      bga_name = excluded.bga_name
    WHERE NOT EXISTS (
      SELECT 1
      FROM game_players gp
      JOIN games g ON g.id = gp.game_id
      WHERE gp.player_id = players.id
        AND g.start_timestamp > :startTimestamp
    )
  `);

  const insertGamePlayer = db.prepare(`
    INSERT INTO game_players (
      game_id,
      player_id,
      player_order,
      bga_elo_after,
      bga_score,
      bga_rank
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  function upsertGameWithPlayers(game: CatalogGameSeed) {
    upsertGame.run({
      bgaId: game.bgaId,
      startTimestamp: game.startTimestamp,
      endTimestamp: game.endTimestamp,
      conceded: null,
      bgaIsRanked: null,
      bgaNormalEnd: null,
      bgaMetadataFetchedAt: game.startTimestamp,
      bgaFullFetchedAt: game.startTimestamp,
      bgaFullImportedAt: game.startTimestamp,
      bgaStatus: "full_imported",
      stackString: game.stackString,
      gameString: game.gameString,
      version: game.version,
    });
    const gameRow = db
      .prepare("SELECT id FROM games WHERE bga_id = ?")
      .get(game.bgaId) as { id: number } | undefined;
    if (!gameRow) {
      throw new Error(`Could not find inserted BGA game ${game.bgaId}`);
    }
    const gameId = gameRow.id;
    let tournamentGameId: number | null = null;

    if (game.tournamentStructureId !== null) {
      const result = updateTournamentGame.run(
        game.tournamentStructureId,
        gameId,
      );
      if (result.changes === 0) {
        insertTournamentGame.run(game.tournamentStructureId, gameId);
      }
      const tournamentGame = findTournamentGame.get(gameId) as
        { id: number } | undefined;
      if (!tournamentGame) {
        throw new Error(`Could not find tournament game for game ${gameId}`);
      }
      tournamentGameId = tournamentGame.id;
    }

    deleteTournamentGamePlayers.run(gameId);
    deleteGamePlayers.run(gameId);
    game.players.forEach((player, index) => {
      if (player.bgaId === null) {
        throw new Error(`Seed player ${player.name} is missing a BGA id`);
      }
      const playerId = `BGA:${player.bgaId}`;
      upsertPlayer.run({
        id: playerId,
        name: player.name,
        bgaId: player.bgaId,
        startTimestamp: game.startTimestamp,
      });
      const result = insertGamePlayer.run(
        gameId,
        playerId,
        index,
        player.elo,
        player.score,
        player.rank,
      );
      if (tournamentGameId !== null) {
        insertTournamentGamePlayer.run(
          tournamentGameId,
          Number(result.lastInsertRowid),
          index + 1,
        );
      }
    });
  }

  db.exec("BEGIN");
  try {
    for (const tournament of catalogTournaments) {
      upsertTournament.run(tournament);
    }

    for (const edition of catalogTournamentEditions) {
      upsertEdition.run({
        id: edition.id,
        tournamentId: edition.tournamentId,
        name: edition.name,
        startDate: edition.startDate,
        finishDate: edition.finishDate,
      });
    }

    for (const structure of catalogTournamentStructure) {
      upsertTournamentStructure.run(structure);
    }

    for (const game of catalogGames) {
      upsertGameWithPlayers(game);
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return {
    tournaments: catalogTournaments.length,
    editions: catalogTournamentEditions.length,
    games: catalogGames.length,
  };
}
