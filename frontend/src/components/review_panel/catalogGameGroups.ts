import type {
  CatalogGameSummary,
  CatalogGamePlayer,
} from "@carcassonne-lab/shared";

export type CatalogGameDuelGroup = {
  games: CatalogGameSummary[];
  key: string;
  players: CatalogGamePlayer[];
};

export type CatalogGameDuelPlayer = {
  player: CatalogGamePlayer;
  wins: number;
};

export function catalogPlayerIdentity(player: CatalogGamePlayer) {
  return (player.bgaId || player.id || player.name).trim().toLocaleLowerCase();
}

export function catalogGameWinnerIndexes(game: CatalogGameSummary) {
  if (!game.endTimestamp) return [];

  const rankedPlayers = game.players.filter((player) => player.rank !== null);
  if (rankedPlayers.length > 0) {
    const winningRank = Math.min(
      ...rankedPlayers.map((player) => player.rank as number),
    );
    return game.players.flatMap((player, index) =>
      player.rank === winningRank ? [index] : [],
    );
  }

  if (game.players.some((player) => player.score === null)) return [];
  const winningScore = Math.max(
    ...game.players.map((player) => player.score as number),
  );
  return game.players.flatMap((player, index) =>
    player.score === winningScore ? [index] : [],
  );
}

export function groupCatalogGamesByDuel(
  games: CatalogGameSummary[],
): CatalogGameDuelGroup[] {
  const groups = new Map<string, CatalogGameDuelGroup>();

  for (const game of games) {
    const playerIdentities = game.players.map(catalogPlayerIdentity).sort();
    const key = playerIdentities.length
      ? playerIdentities.join("\u001f")
      : `game:${game.id}`;
    const existingGroup = groups.get(key);

    if (existingGroup) {
      existingGroup.games.push(game);
      continue;
    }

    groups.set(key, {
      games: [game],
      key,
      players: game.players,
    });
  }

  return [...groups.values()].map((group) => {
    const sortedGames = [...group.games].sort(
      (left, right) => Number(left.id) - Number(right.id),
    );
    const latestPlayersByIdentity = new Map(
      sortedGames[sortedGames.length - 1].players.map((player) => [
        catalogPlayerIdentity(player),
        player,
      ]),
    );
    return {
      ...group,
      games: sortedGames,
      players: sortedGames[0].players.map(
        (player) =>
          latestPlayersByIdentity.get(catalogPlayerIdentity(player)) || player,
      ),
    };
  });
}

export function summarizeCatalogGameDuel(
  group: CatalogGameDuelGroup,
): CatalogGameDuelPlayer[] {
  const players = group.players.map((player) => ({ player, wins: 0 }));
  const playersByIdentity = new Map(
    players.map((summary) => [catalogPlayerIdentity(summary.player), summary]),
  );

  for (const game of group.games) {
    const winnerIndexes = catalogGameWinnerIndexes(game);
    if (winnerIndexes.length !== 1) continue;

    const winner = game.players[winnerIndexes[0]];
    const summary = playersByIdentity.get(catalogPlayerIdentity(winner));
    if (summary) summary.wins += 1;
  }

  return players;
}
