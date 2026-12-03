import { CatalogGame, CatalogGameSummary } from "@carcassonne-lab/shared";

export function getCatalogGameResolverPath(
  game: Pick<CatalogGameSummary, "id">,
) {
  return `/catalog/${encodeURIComponent(game.id)}`;
}

export function getCatalogGamePath(game: CatalogGame) {
  if (
    game.version === null ||
    game.position === null ||
    game.stackString === null ||
    game.gameString === null
  ) {
    throw new Error(`Catalog game ${game.id} does not have replay data`);
  }

  const path = `/${game.version}/${game.position}/${game.stackString}/${game.gameString}`;
  const params = new URLSearchParams();
  const playerNames = game.players.map((player) => player.name);
  const playerColors = game.players.map((player) => player.color);

  if (playerNames.length) {
    params.set("players", playerNames.join(","));
  }

  if (playerColors.length && playerColors.every(Boolean)) {
    params.set("colors", playerColors.join(","));
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
