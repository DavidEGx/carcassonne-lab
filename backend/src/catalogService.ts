import type {
  CatalogGame,
  CatalogGamePlayer,
  CatalogGameSummary,
  CatalogPlayerSuggestion,
  GameSearchQuery,
  GameSearchResponse,
  Tournament,
  TournamentEdition,
  TournamentNavigation,
  TournamentNavigationEdition,
  TournamentNavigationTournament,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";
import { type CatalogDb } from "../db/catalogDb.js";

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const BGA_DISPLAY_ELO_OFFSET = 1300;
export const TOURNAMENT_NAVIGATION_CACHE_TYPE = "tournament-navigation:v1";

type GameSummaryRow = {
  id: number;
  bga_id: string | null;
  tournament_id: string | null;
  tournament_edition_id: string | null;
  tournament_name: string | null;
  tournament_edition_name: string | null;
  tournament_structure_id: number | null;
  tournament_structure_name: string | null;
  tournament_game_url: string | null;
  start_timestamp: string;
  end_timestamp: string | null;
};

type GameRow = GameSummaryRow & {
  stack_string: string | null;
  game_string: string | null;
  version: number | null;
};

type PlayerRow = {
  id: string;
  bga_id: string | null;
  color: string | null;
  name: string;
  elo: number | null;
  score: number | null;
  rank: number | null;
};

type GamePlayerRow = PlayerRow & {
  game_id: number;
};

type GameSummaryPlayerRow = GameSummaryRow & {
  player_id: string | null;
  player_bga_id: string | null;
  player_color: string | null;
  player_elo: number | null;
  player_name: string | null;
  player_rank: number | null;
  player_score: number | null;
};

type StructureGameSummaryPlayerRow = Omit<
  GameSummaryPlayerRow,
  "tournament_edition_name" | "tournament_name" | "tournament_structure_name"
>;

type CountRow = {
  count: number;
};

type CacheRow = {
  data: string;
};

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function prefixLikeValue(value: string) {
  return `${normalize(value)}%`;
}

function catalogGameId(row: Pick<GameSummaryRow, "id">) {
  return String(row.id);
}

function normalizeGameId(value: string) {
  const normalized = normalize(value);
  return normalized.startsWith("bga-") ? normalized.slice(4) : normalized;
}

function toBgaDisplayElo(internalElo: number | null) {
  if (internalElo === null) return null;

  return Math.floor(Math.max(0, internalElo - BGA_DISPLAY_ELO_OFFSET));
}

function toBgaInternalElo(displayElo: number) {
  return displayElo + BGA_DISPLAY_ELO_OFFSET;
}

function pageSizeFor(query: GameSearchQuery) {
  if (!query.pageSize || query.pageSize < 1) return DEFAULT_PAGE_SIZE;

  return Math.min(query.pageSize, MAX_PAGE_SIZE);
}

function pageFor(query: GameSearchQuery) {
  if (!query.page || query.page < 1) return 1;

  return query.page;
}

function toCatalogGame(
  row: GameRow,
  players: CatalogGamePlayer[],
): CatalogGame {
  const replayAvailable =
    row.stack_string !== null &&
    row.game_string !== null &&
    row.version !== null;

  return {
    id: catalogGameId(row),
    bgaId: row.bga_id,
    url: row.tournament_game_url,
    tournamentId: row.tournament_id,
    tournamentName: row.tournament_name,
    tournamentEditionId: row.tournament_edition_id,
    tournamentEditionName: row.tournament_edition_name,
    tournamentStructureId: row.tournament_structure_id,
    tournamentStructureName: row.tournament_structure_name,
    players,
    startTimestamp: row.start_timestamp,
    endTimestamp: row.end_timestamp,
    replayAvailable,
    stackString: row.stack_string,
    gameString: row.game_string,
    version: row.version,
    position: replayAvailable ? 0 : null,
  };
}

function toCatalogGameSummary(
  row: GameSummaryRow,
  players: CatalogGamePlayer[],
): CatalogGameSummary {
  return {
    id: catalogGameId(row),
    bgaId: row.bga_id,
    url: row.tournament_game_url,
    tournamentId: row.tournament_id,
    tournamentName: row.tournament_name,
    tournamentEditionId: row.tournament_edition_id,
    tournamentEditionName: row.tournament_edition_name,
    tournamentStructureId: row.tournament_structure_id,
    tournamentStructureName: row.tournament_structure_name,
    players,
    startTimestamp: row.start_timestamp,
    endTimestamp: row.end_timestamp,
  };
}

function toStructureGameSummary(
  row: StructureGameSummaryPlayerRow,
  players: CatalogGamePlayer[],
): CatalogGameSummary {
  return {
    id: catalogGameId(row),
    bgaId: row.bga_id,
    url: row.tournament_game_url,
    tournamentId: row.tournament_id,
    tournamentEditionId: row.tournament_edition_id,
    tournamentStructureId: row.tournament_structure_id,
    players,
    startTimestamp: row.start_timestamp,
    endTimestamp: row.end_timestamp,
  };
}

function toCatalogPlayer(player: PlayerRow): CatalogGamePlayer {
  return {
    id: player.id,
    color: player.color,
    bgaId: player.bga_id,
    name: player.name,
    elo: toBgaDisplayElo(player.elo),
    score: player.score,
    rank: player.rank,
  };
}

function buildWhereClause(query: GameSearchQuery) {
  const clauses: string[] = ["g.show = 1"];
  const params: Record<string, string | number> = {};

  if (query.gameId) {
    clauses.push("(g.id = :gameId OR g.bga_id = :gameId)");
    params.gameId = normalizeGameId(query.gameId);
  }

  const playerIds = [
    ...new Set(query.playerIds?.map((id) => id.trim()).filter(Boolean) || []),
  ];
  if (playerIds.length > 0) {
    const playerIdParams = playerIds.map((playerId, index) => {
      const paramName = `selectedPlayerId${index}`;
      params[paramName] = playerId;
      return `:${paramName}`;
    });
    params.selectedPlayerMatchCount = playerIds.length === 1 ? 1 : 2;
    clauses.push(`
      g.id IN (
        SELECT gp.game_id
        FROM game_players gp
        WHERE gp.player_id IN (${playerIdParams.join(", ")})
        GROUP BY gp.game_id
        HAVING COUNT(DISTINCT gp.player_id) >= :selectedPlayerMatchCount
      )
    `);
  }

  if (query.minElo !== undefined || query.maxElo !== undefined) {
    const eloClauses = ["gp.bga_elo_after IS NOT NULL"];
    if (query.minElo !== undefined) {
      eloClauses.push("gp.bga_elo_after >= :minElo");
      params.minElo = toBgaInternalElo(query.minElo);
    }
    if (query.maxElo !== undefined) {
      eloClauses.push("gp.bga_elo_after <= :maxElo");
      params.maxElo = toBgaInternalElo(query.maxElo);
    }

    clauses.push(`
      EXISTS (
        SELECT 1
        FROM game_players gp
        WHERE gp.game_id = g.id
          AND ${eloClauses.join(" AND ")}
      )
    `);
  }

  if (query.startedAfter) {
    clauses.push("g.start_timestamp >= :startedAfter");
    params.startedAfter = query.startedAfter;
  }

  if (query.startedBefore) {
    clauses.push("g.start_timestamp <= :startedBefore");
    params.startedBefore = query.startedBefore;
  }

  return {
    params,
    whereSql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
  };
}

export function createCatalogService(catalogDb: CatalogDb) {
  async function playersForGame(gameId: number): Promise<CatalogGamePlayer[]> {
    const rows = await catalogDb.all<PlayerRow>(
      `
          SELECT
            p.id,
            p.bga_id,
            gp.player_color AS color,
            p.name,
            gp.bga_elo_after AS elo,
            gp.bga_score AS score,
            gp.bga_rank AS rank
          FROM game_players gp
          JOIN players p ON p.id = gp.player_id
          WHERE gp.game_id = ?
          ORDER BY gp.player_order
        `,
      [gameId],
    );

    return rows.map((player) => {
      return toCatalogPlayer(player);
    });
  }

  async function playersForGames(
    gameIds: number[],
  ): Promise<Map<number, CatalogGamePlayer[]>> {
    if (gameIds.length === 0) return new Map();

    const placeholders = gameIds.map(() => "?").join(", ");
    const rows = await catalogDb.all<GamePlayerRow>(
      `
          SELECT
            gp.game_id,
            p.id,
            p.bga_id,
            gp.player_color AS color,
            p.name,
            gp.bga_elo_after AS elo,
            gp.bga_score AS score,
            gp.bga_rank AS rank
          FROM game_players gp
          JOIN players p ON p.id = gp.player_id
          WHERE gp.game_id IN (${placeholders})
          ORDER BY gp.game_id, gp.player_order
        `,
      gameIds,
    );

    const playersByGameId = new Map<number, CatalogGamePlayer[]>();
    for (const row of rows) {
      const players = playersByGameId.get(row.game_id) || [];
      players.push(toCatalogPlayer(row));
      playersByGameId.set(row.game_id, players);
    }

    return playersByGameId;
  }

  async function listPlayerSuggestions(
    prefix: string,
  ): Promise<CatalogPlayerSuggestion[]> {
    const normalizedPrefix = normalize(prefix);
    if (!normalizedPrefix) return [];

    const rows = await catalogDb.all<PlayerRow>(
      `
          SELECT id, bga_id, name
          FROM players
          WHERE name LIKE :prefix COLLATE NOCASE
          ORDER BY name COLLATE NOCASE
          LIMIT 10
        `,
      { prefix: prefixLikeValue(prefix) },
    );

    return rows.map((player) => {
      return {
        id: player.id,
        name: player.name,
      };
    });
  }

  async function searchGames(
    query: GameSearchQuery,
  ): Promise<GameSearchResponse> {
    const page = pageFor(query);
    const pageSize = pageSizeFor(query);
    const start = (page - 1) * pageSize;
    const where = buildWhereClause(query);
    const params = { ...where.params, pageSize, start };

    const totalRow = await catalogDb.get<CountRow>(
      `
          SELECT count(*) AS count
          FROM games g
          ${where.whereSql}
        `,
      where.params,
    );

    const rows = await catalogDb.all<GameSummaryRow>(
      `
          SELECT
            g.id,
            g.bga_id,
            NULL AS tournament_id,
            NULL AS tournament_edition_id,
            NULL AS tournament_name,
            NULL AS tournament_edition_name,
            tg.tournament_structure_id,
            NULL AS tournament_structure_name,
            tg.url AS tournament_game_url,
            g.start_timestamp,
            g.end_timestamp
          FROM games g
          LEFT JOIN tournament_games tg ON tg.game_id = g.id
          ${where.whereSql}
          ORDER BY g.start_timestamp DESC
          LIMIT :pageSize OFFSET :start
        `,
      params,
    );

    const playersByGameId = await playersForGames(rows.map((row) => row.id));

    return {
      games: rows.map((row) =>
        toCatalogGameSummary(row, playersByGameId.get(row.id) || []),
      ),
      total: totalRow?.count || 0,
      page,
      pageSize,
    };
  }

  async function getGame(id: string): Promise<CatalogGame | undefined> {
    const row = await catalogDb.get<GameRow>(
      `
          SELECT
            g.id,
            g.bga_id,
            t.id AS tournament_id,
            te.id AS tournament_edition_id,
            t.name AS tournament_name,
            te.name AS tournament_edition_name,
            ts.id AS tournament_structure_id,
            ts.name AS tournament_structure_name,
            tg.url AS tournament_game_url,
            g.start_timestamp,
            g.end_timestamp,
            g.stack_string,
            g.game_string,
            g.version
          FROM games g
          LEFT JOIN tournament_games tg ON tg.game_id = g.id
          LEFT JOIN tournament_structure ts
            ON ts.id = tg.tournament_structure_id
          LEFT JOIN tournament_editions te ON te.id = ts.edition_id
          LEFT JOIN tournaments t ON t.id = te.tournament_id
          WHERE g.id = ?
        `,
      [id],
    );

    return row ? toCatalogGame(row, await playersForGame(row.id)) : undefined;
  }

  async function listTournaments(): Promise<Tournament[]> {
    return catalogDb.all<Tournament>(
      "SELECT id, icon, name, url FROM tournaments ORDER BY ord IS NOT NULL, ord, name COLLATE NOCASE, id",
    );
  }

  async function listTournamentEditions(
    tournamentId: string,
  ): Promise<TournamentEdition[]> {
    return catalogDb.all<TournamentEdition>(
      `
          SELECT
            edition.id,
            edition.tournament_id AS tournamentId,
            edition.name,
            edition.start_date AS startDate,
            edition.finish_date AS finishDate,
            root.id AS rootStructureId
          FROM tournament_editions edition
          LEFT JOIN tournament_structure root
            ON root.edition_id = edition.id
           AND root.parent_id IS NULL
          WHERE edition.tournament_id = ?
            AND edition.show <> 0
          ORDER BY edition.ord IS NOT NULL, edition.ord, edition.start_date DESC
        `,
      [tournamentId],
    );
  }

  async function listEditionTournamentStructure(
    editionId: string,
  ): Promise<TournamentStructureNode[]> {
    type StructureRow = {
      id: number;
      name: string;
      navigation_mode: TournamentStructureNode["navigationMode"];
      team1_name?: string | null;
      team2_name?: string | null;
      team1_duel_wins?: number | null;
      team2_duel_wins?: number | null;
      parent_id: number | null;
      show: number;
      game_count: number;
    };
    type StructureGamePlayerRow = {
      structure_id: number;
      game_id: number;
      player_id: string;
    };

    const [rows, gamePlayerRows] = await Promise.all([
      catalogDb.all<StructureRow>(
        // The cache can be refreshed on a serving DB built before team scores.
        `
          SELECT
            ts.*,
            count(g.id) AS game_count
          FROM tournament_structure ts
          JOIN tournament_editions edition ON edition.id = ts.edition_id
          LEFT JOIN tournament_games tg ON tg.tournament_structure_id = ts.id
          LEFT JOIN games g ON g.id = tg.game_id AND g.show = 1
          WHERE ts.edition_id = ?
            AND edition.show <> 0
          GROUP BY
            ts.id,
            ts.name,
            ts.navigation_mode,
            ts.parent_id,
            ts.show,
            ts.ord
          ORDER BY ts.parent_id, ts.ord
        `,
        [editionId],
      ),
      catalogDb.all<StructureGamePlayerRow>(
        `
          SELECT
            tg.tournament_structure_id AS structure_id,
            g.id AS game_id,
            gp.player_id
          FROM tournament_games tg
          JOIN tournament_structure structure
            ON structure.id = tg.tournament_structure_id
          JOIN tournament_editions edition
            ON edition.id = structure.edition_id
          JOIN games g ON g.id = tg.game_id
          JOIN game_players gp ON gp.game_id = g.id
          WHERE structure.edition_id = ?
            AND structure.show <> 0
            AND edition.show <> 0
            AND g.show = 1
          ORDER BY tg.tournament_structure_id, g.id, gp.player_order
        `,
        [editionId],
      ),
    ]);

    const rowsByParentId = new Map<number | null, StructureRow[]>();
    for (const row of rows) {
      const siblings = rowsByParentId.get(row.parent_id) || [];
      siblings.push(row);
      rowsByParentId.set(row.parent_id, siblings);
    }

    const visibleIds = new Set<number>();
    const addVisibleDescendants = (parentId: number | null) => {
      for (const row of rowsByParentId.get(parentId) || []) {
        if (row.show === 0) continue;
        visibleIds.add(row.id);
        addVisibleDescendants(row.id);
      }
    };
    addVisibleDescendants(null);

    const visibleRows = rows.filter((row) => visibleIds.has(row.id));

    const playerIdsByStructureAndGame = new Map<
      number,
      Map<number, string[]>
    >();
    for (const row of gamePlayerRows) {
      const gamesForStructure =
        playerIdsByStructureAndGame.get(row.structure_id) || new Map();
      const playerIds = gamesForStructure.get(row.game_id) || [];
      playerIds.push(row.player_id);
      gamesForStructure.set(row.game_id, playerIds);
      playerIdsByStructureAndGame.set(row.structure_id, gamesForStructure);
    }

    const duelCounts = new Map<number, number>();
    for (const [structureId, games] of playerIdsByStructureAndGame) {
      const duelKeys = new Set(
        [...games.values()].map((playerIds) =>
          [...playerIds].sort().join("\u001f"),
        ),
      );
      duelCounts.set(structureId, duelKeys.size);
    }

    const nodes = new Map<number, TournamentStructureNode>();
    const roots: TournamentStructureNode[] = [];

    for (const row of visibleRows) {
      const node: TournamentStructureNode = {
        id: row.id,
        name: row.name,
        navigationMode: row.navigation_mode,
        gameCount: row.game_count,
        duelCount: duelCounts.get(row.id) || 0,
        children: [],
      };
      if (
        node.navigationMode === "team_match" &&
        row.team1_name?.trim() &&
        row.team2_name?.trim() &&
        typeof row.team1_duel_wins === "number" &&
        typeof row.team2_duel_wins === "number"
      ) {
        node.teamMatch = {
          team1Name: row.team1_name,
          team2Name: row.team2_name,
          team1DuelWins: row.team1_duel_wins,
          team2DuelWins: row.team2_duel_wins,
        };
      }
      nodes.set(row.id, node);
    }

    for (const row of visibleRows) {
      const node = nodes.get(row.id)!;
      const parent =
        row.parent_id === null ? undefined : nodes.get(row.parent_id);
      if (parent) parent.children.push(node);
      else roots.push(node);
    }

    return roots;
  }

  async function buildTournamentNavigation(): Promise<TournamentNavigation> {
    const tournaments = await listTournaments();
    const navigationTournaments: TournamentNavigationTournament[] = [];

    for (const tournament of tournaments) {
      const editions = await listTournamentEditions(tournament.id);
      const navigationEditions: TournamentNavigationEdition[] = [];

      for (const edition of editions) {
        navigationEditions.push({
          ...edition,
          structure: await listEditionTournamentStructure(edition.id),
        });
      }

      navigationTournaments.push({
        ...tournament,
        editions: navigationEditions,
      });
    }

    return { tournaments: navigationTournaments };
  }

  async function getTournamentNavigation(): Promise<TournamentNavigation> {
    const row = await catalogDb.get<CacheRow>(
      "SELECT data FROM cache WHERE type = ?",
      [TOURNAMENT_NAVIGATION_CACHE_TYPE],
    );
    if (!row) {
      throw new Error(
        "Tournament navigation cache is missing; refresh the cache before starting the application",
      );
    }

    const navigation = JSON.parse(row.data) as TournamentNavigation;
    if (!Array.isArray(navigation.tournaments)) {
      throw new Error("Tournament navigation cache is invalid");
    }

    return navigation;
  }

  async function refreshTournamentNavigationCache(): Promise<TournamentNavigation> {
    const navigation = await buildTournamentNavigation();
    await catalogDb.run(
      `
        INSERT INTO cache (type, data)
        VALUES (?, ?)
        ON CONFLICT(type) DO UPDATE SET data = excluded.data
      `,
      [TOURNAMENT_NAVIGATION_CACHE_TYPE, JSON.stringify(navigation)],
    );
    return navigation;
  }

  async function listEditionTournamentStructureGames(
    editionId: string,
    tournamentStructureId: number,
  ): Promise<CatalogGameSummary[]> {
    const rows = await catalogDb.all<StructureGameSummaryPlayerRow>(
      `
          SELECT
            g.id,
            g.bga_id,
            tg.url AS tournament_game_url,
            edition.tournament_id,
            edition.id AS tournament_edition_id,
            tg.tournament_structure_id,
            g.start_timestamp,
            g.end_timestamp,
            p.id AS player_id,
            p.bga_id AS player_bga_id,
            gp.player_color,
            p.name AS player_name,
            gp.bga_elo_after AS player_elo,
            gp.bga_score AS player_score,
            gp.bga_rank AS player_rank
          FROM tournament_games tg
          JOIN tournament_structure structure
            ON structure.id = tg.tournament_structure_id
          JOIN tournament_editions edition
            ON edition.id = structure.edition_id
          JOIN games g ON g.id = tg.game_id
          JOIN tournament_game_players tgp
            ON tgp.tournament_game_id = tg.id
          JOIN game_players gp ON gp.id = tgp.game_player_id
          JOIN players p ON p.id = gp.player_id
          WHERE tg.tournament_structure_id = ?
            AND structure.edition_id = ?
            AND structure.show <> 0
            AND edition.show <> 0
            AND g.show = 1
          ORDER BY tg.ord, tg.id, tgp.ord
        `,
      [tournamentStructureId, editionId],
    );

    const gamesById = new Map<number, CatalogGameSummary>();
    for (const row of rows) {
      let game = gamesById.get(row.id);
      if (!game) {
        game = toStructureGameSummary(row, []);
        gamesById.set(row.id, game);
      }

      if (row.player_name !== null) {
        game.players.push(
          toCatalogPlayer({
            id: row.player_id!,
            bga_id: row.player_bga_id,
            color: row.player_color,
            name: row.player_name,
            elo: row.player_elo,
            score: row.player_score,
            rank: row.player_rank,
          }),
        );
      }
    }

    return [...gamesById.values()];
  }

  return {
    buildTournamentNavigation,
    getGame,
    getTournamentNavigation,
    listEditionTournamentStructureGames,
    listEditionTournamentStructure,
    listPlayerSuggestions,
    listTournamentEditions,
    listTournaments,
    refreshTournamentNavigationCache,
    searchGames,
  };
}
