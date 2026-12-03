import { MOVEMENT_PARTS } from "./constants";
import Game from "./Game";
import { GameDocument } from "./GameDocument";
import GameLoadError from "./GameLoadError";
import Stack from "./Stack";
import PlacedTile from "./Tile/PlacedTile";

export type GameReplay = {
  game: Game;
  maxPosition: number;
  currentPosition: number;
};

export function replayGame(
  document: GameDocument,
  onMoveScored?: (game: Game) => void,
): GameReplay {
  const game = new Game(
    new Stack([...document.stack]),
    document.players.map((player) => player.name),
    document.players.map((player) => player.color),
  );
  const maxPosition = document.movements.length * MOVEMENT_PARTS;
  const currentPosition = Math.min(maxPosition, document.position);

  let lastPlacedTile: PlacedTile | null = null;
  let discardIndex = 0;
  const applyDiscards = (movementIndex: number) => {
    while (document.discardPositions[discardIndex] === movementIndex) {
      try {
        game.discardTile();
      } catch (error) {
        throw new GameLoadError(
          "illegal-replay",
          error instanceof Error ? error.message : "Invalid discarded tile",
        );
      }
      discardIndex += 1;
    }
  };

  for (let i = 0; i < currentPosition; i++) {
    const movement = document.movements[Math.floor(i / MOVEMENT_PARTS)];

    if (i % MOVEMENT_PARTS === 0) {
      applyDiscards(Math.floor(i / MOVEMENT_PARTS));
      const tile = game.stack.tiles[0];
      lastPlacedTile = game.placeTile({
        tile,
        rotation: movement.rotation,
        col: movement.col,
        row: movement.row,
      });
    } else if (i % MOVEMENT_PARTS === 1) {
      if (!lastPlacedTile) {
        throw new GameLoadError(
          "illegal-replay",
          "Tile not placed. This shouldn't ever happen",
        );
      }

      game.placeMeeple(lastPlacedTile, movement.meeplePosition);
    } else {
      game.score();
      onMoveScored?.(game);
    }
  }

  if (currentPosition % MOVEMENT_PARTS === 0) {
    applyDiscards(currentPosition / MOVEMENT_PARTS);
  }

  return { game, maxPosition, currentPosition };
}
