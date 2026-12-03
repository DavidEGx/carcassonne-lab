import {
  CURRENT_GAME_VERSION,
  formatGamePath,
  parseGamePath,
} from "./GameCodec";
import { EncodedMovement } from "./GameDocument";
import GameLoadError from "./GameLoadError";
import Game from "./Game";
import { replayGame } from "./GameReplay";
import Stack from "./Stack";
import Tile from "./Tile/Tile";
import { shuffle } from "./shuffle";
import { chooseGuestPlayerNames } from "./guestPlayers";

class GameFactory {
  static create(): Game {
    return new Game(
      new Stack(),
      [...chooseGuestPlayerNames()],
      ["red", "blue"],
    );
  }

  static serialize(
    game: Game,
    position: number = 0,
    movement?: {
      tile: Tile;
      rotation: number;
      col: number;
      row: number;
    },
  ): string {
    const encodedMovements: EncodedMovement[] = [];
    const movements = [...game.board.movements];
    for (const movement of movements.splice(1)) {
      encodedMovements.push({
        col: movement.col,
        row: movement.row,
        rotation: movement.placedTile.rotatedTile.rotation,
        meeplePosition: movement.placedTile.meeple?.position || 0,
      });
    }

    if (movement) {
      encodedMovements.push({
        col: movement.col,
        row: movement.row,
        rotation: movement.rotation,
        meeplePosition: 0,
      });
    }

    return formatGamePath({
      version: CURRENT_GAME_VERSION,
      position,
      discardPositions: game.discardPositions,
      stack: this._stackTilesForSerialization(game, movement),
      movements: encodedMovements,
      players: game.players.map((player) => ({
        name: player.name,
        color: player.colorCode,
      })),
    });
  }

  static deserialize(
    gameString: string,
    playerNames: string[],
    playerColors: string[],
  ): Game {
    const document = parseGamePath(gameString, playerNames, playerColors);
    if (document.version !== CURRENT_GAME_VERSION) {
      throw new GameLoadError(
        "unsupported-version",
        `Unsupported version: ${document.version}`,
      );
    }

    return replayGame(document).game;
  }

  private static _stackTilesForSerialization(
    game: Game,
    movement?: {
      tile: Tile;
      rotation: number;
      col: number;
      row: number;
    },
  ) {
    if (!movement || game.stack.tiles[0]?.id === movement.tile.id) {
      return game.stack.originalTiles;
    }

    const drawnCount =
      game.stack.originalTiles.length - game.stack.tiles.length;
    const fixedTiles = game.stack.originalTiles.slice(0, drawnCount);
    const remainingTiles = game.stack.tiles.filter(
      (tile) => tile.id !== movement.tile.id,
    );

    return [...fixedTiles, movement.tile, ...shuffle(remainingTiles)];
  }
}

export default GameFactory;
