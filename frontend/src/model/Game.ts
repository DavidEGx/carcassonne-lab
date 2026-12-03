import Board from "./Board";
import Stack from "./Stack";
import Player from "./Player";
import { GAME_STATE, ROTATION } from "./constants";
import PlacedTile from "./Tile/PlacedTile";
import Tile from "./Tile/Tile";
import FeatureManager from "./Feature/FeatureManager";
import { resolvePlayerColors } from "./playerColors";

class Game {
  activePlayerIdx: number;
  board: Board;
  discardPositions: number[];
  discardedTiles: Tile[];
  featureManager: FeatureManager;
  players: Player[];
  stack: Stack;
  state: GAME_STATE;

  constructor(stack: Stack, playerNames: string[], playerColors: string[]) {
    this.stack = stack;
    this.board = new Board();
    this.discardPositions = [];
    this.discardedTiles = [];

    if (playerNames.length >= 2) {
      const colors = resolvePlayerColors(playerNames.length, playerColors);
      this.players = [];
      for (let i = 0; i < playerNames.length; i++) {
        this.players.push(new Player(playerNames[i], colors[i]));
      }
    } else {
      this.players = [new Player("Pepe", "red"), new Player("Paco", "blue")];
    }
    this.featureManager = new FeatureManager(this.board);
    this.activePlayerIdx = 0;
    this.placeTile({
      tile: this.stack.getStartingTile(),
      rotation: ROTATION.NONE,
      col: 0,
      row: 0,
    });
    this.state = GAME_STATE.EXPECTING_TILE;
  }

  placeTile({
    tile,
    typeId,
    rotation,
    col,
    row,
  }: {
    tile?: Tile;
    typeId?: number;
    rotation: number;
    col: number;
    row: number;
  }) {
    const tileFound = this.stack.draw({ tile, typeId });
    const placedTile = this.board.placeTile({
      tile: tileFound,
      rotation,
      col,
      row,
    });
    this.featureManager.addFeatures(placedTile);
    this.featureManager.updateUnrealizedScores();
    this.state = GAME_STATE.EXPECTING_MEEPLE;
    return placedTile;
  }

  placeMeeple(placedTile: PlacedTile, position: number) {
    if (position !== 0) {
      const meeple = this.activePlayer.meeples.pop();
      if (!meeple) {
        throw new Error("No meeple available");
      }
      this.featureManager.addMeeple(placedTile, position, meeple);
    }
    this.state = GAME_STATE.SCORING;
  }

  discardTile() {
    if (this.state !== GAME_STATE.EXPECTING_TILE) {
      throw new Error("Game is not expecting a tile");
    }

    const tile = this.stack.tiles[0];
    if (!tile) {
      throw new Error("No tile available to discard");
    }
    if (this.board.canPlaceTileAnywhere(tile)) {
      throw new Error("Cannot discard a placeable tile");
    }

    this.discardPositions.push(this.board.movements.length - 1);
    this.discardedTiles.push(this.stack.draw({ tile }));
    if (this.stack.tiles.length === 0) {
      this.scoreEndgame();
      this.state = GAME_STATE.GAME_OVER;
    }
  }

  score() {
    this.featureManager.score();
    this.activePlayerIdx = (this.activePlayerIdx + 1) % this.players.length;
    if (this.stack.tiles.length === 0) {
      this.scoreEndgame();
      this.state = GAME_STATE.GAME_OVER;
      return;
    }
    this.state = GAME_STATE.EXPECTING_TILE;
  }

  private scoreEndgame() {
    for (const player of this.players) {
      player.scoreUnfinishedFeatures();
    }
  }

  get availableMeepleSpots() {
    if (this.activePlayer.meeples.length > 0) {
      return this.featureManager.availableMeepleSpots();
    }
    return [];
  }

  get activePlayer() {
    return this.players[this.activePlayerIdx];
  }

  get nextPlayer() {
    const nextPlayerIdx = (this.activePlayerIdx + 1) % this.players.length;
    return this.players[nextPlayerIdx];
  }

  /**
   * Returns the tile at a given position.
   * @param move The move you want to get the tile for.
   * @returns The tile at a given position, if any.
   */
  tileAtPosition(position: number): Tile | undefined {
    if (this.board.movements[position]) {
      return this.board.movements[position].placedTile.rotatedTile.tile;
    } else {
      return undefined;
    }
  }
}

export default Game;
