import type Game from "./Game";
import type { GameDocument } from "./GameDocument";
import { shuffle } from "./shuffle";
import type Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";

/** Tiles still available in the base game, including tiles omitted by a replay. */
export function remainingReviewTiles(game: Game): Tile[] {
  const usedIds = new Set([
    ...game.board.movements.map(
      (movement) => movement.placedTile.rotatedTile.tile.id,
    ),
    ...game.discardedTiles.map((tile) => tile.id),
  ]);
  return TileFactory.getAll().filter((tile) => !usedIds.has(tile.id));
}

export function stackForSelectedTile(
  document: GameDocument,
  game: Game,
  tile: Tile,
) {
  const drawnCount = document.stack.length - game.stack.tiles.length;
  const stackIds = new Set(game.stack.tiles.map((stackTile) => stackTile.id));
  const missingTiles = remainingReviewTiles(game).filter(
    (remainingTile) => !stackIds.has(remainingTile.id),
  );
  const usesManualTile = game.stack.tiles[0]?.id !== tile.id;
  if (!usesManualTile && missingTiles.length === 0) {
    return { stack: document.stack, usesManualTile };
  }

  const futureTiles = game.stack.tiles.filter(
    (stackTile) => stackTile.id !== tile.id,
  );
  const addedTiles = missingTiles.filter(
    (missingTile) => missingTile.id !== tile.id,
  );
  return {
    stack: [
      ...document.stack.slice(0, drawnCount),
      tile,
      ...(usesManualTile
        ? shuffle([...futureTiles, ...addedTiles])
        : [...futureTiles, ...addedTiles]),
    ],
    usesManualTile,
  };
}
