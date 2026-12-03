import Board from "../Board";
import Meeple from "../Meeple";
import Player from "../Player";
import PlacedTile from "../Tile/PlacedTile";

/**
 * Represents a feature on the board.
 *
 * In the base game, this can be a road, city, field, or monastery.
 * The feature contains all the tiles that are part of it, as well as any meeples that are on it.
 */
abstract class Feature {
  private static _nextId: number = 1;
  id: number;
  board: Board;
  meeples: Meeple[] = [];
  tiles: {
    [key: number]: {
      [key: number]: { tile: PlacedTile; cells: Set<string> };
    };
  } = {};
  private _isFinished = false;

  constructor(board: Board, tile: PlacedTile, row: number, col: number) {
    this.id = Feature._nextId++;
    this.board = board;
    this.tiles[tile.row] = {};
    this.tiles[tile.row][tile.col] = {
      tile,
      cells: new Set([`${row},${col}`]),
    };
  }

  /**
   * Add a cell to the feature.
   *
   * @param placedTile The tile that is being added to the feature.
   * @param row The row of the cell to add.
   * @param col The column of the cell to add.
   */
  addCell(placedTile: PlacedTile, row: number, col: number) {
    const foundTile =
      this.tiles[placedTile.row] && this.tiles[placedTile.row][placedTile.col];
    if (foundTile) {
      foundTile.cells.add(`${row},${col}`);
      return;
    }

    console.error("Tile not found in feature", placedTile);
  }

  /**
   * Destroy the feature.
   * Use after merging it with another feature.
   */
  destroy() {
    this.meeples = [];
    this.tiles = {};
  }

  /**
   * @returns The players that have meeples on this feature but don't have
   * majority.
   */
  losers(): Player[] {
    const players = this.players();
    const winners = this.winners();
    return players.filter((p) => !winners.includes(p));
  }

  /**
   * Merget two features.
   * This is used when two features are connected by a new tile.
   *
   * @param that The feature to merge with this one.
   */
  merge(that: Feature) {
    for (const row in that.tiles) {
      if (!this.tiles[row]) {
        // Add the whole row.
        this.tiles[row] = that.tiles[row];
        continue;
      }

      for (const col in that.tiles[row]) {
        if (!this.tiles[row][col]) {
          // Add the whole cell.
          this.tiles[row][col] = that.tiles[row][col];
          continue;
        }

        // Add the cells.
        this.tiles[row][col].cells = new Set([
          ...this.tiles[row][col].cells,
          ...that.tiles[row][col].cells,
        ]);
      }
    }

    // Update the meeples in placed tiles.
    for (const row in that.tiles) {
      for (const col in that.tiles[row]) {
        const { tile } = that.tiles[row][col];
        if (tile.meeple?.featureId === that.id) {
          tile.meeple.featureId = this.id;
        }
      }
    }

    // Add the meeples
    for (const meeple of that.meeples) {
      this.meeples.push(meeple);
    }

    // Remove score from the other feature
    for (const player of that.players()) {
      delete player.unfinishedFeatures[that.id];
    }

    that.destroy();
  }

  finished(): boolean {
    if (this._isFinished) return true;

    for (const row of Object.keys(this.tiles).map(Number)) {
      for (const col of Object.keys(this.tiles[row]).map(Number)) {
        const cells = this.tiles[row][col].cells;
        if (cells.has("0,2")) {
          if (!this.tiles[row - 1]) return false;
          if (!this.tiles[row - 1][col]) return false;
        }
        if (cells.has("2,4")) {
          if (!this.tiles[row][col + 1]) return false;
        }
        if (cells.has("4,2")) {
          if (!this.tiles[row + 1]) return false;
          if (!this.tiles[row + 1][col]) return false;
        }
        if (cells.has("2,0")) {
          if (!this.tiles[row][col - 1]) return false;
        }
      }
    }
    this._isFinished = true;
    return true;
  }

  abstract meepleClass(): string;

  /**
   * @returns The players that have meeples on this feature.
   */
  players(): Player[] {
    return this.meeples.map((m) => m.player);
  }

  removeMeeples() {
    // Get meeples back to player.
    for (const meeple of this.meeples) {
      meeple.player.meeples.push(meeple);
    }

    // Remove meeples from feature.
    this.meeples = [];

    // Remove meeples from all placed tiles.
    for (const row of Object.keys(this.tiles).map(Number)) {
      for (const col of Object.keys(this.tiles[row]).map(Number)) {
        const { tile } = this.tiles[row][col];
        if (tile.meeple?.featureId === this.id) {
          tile.removeMeeple();
        }
      }
    }
  }

  /**
   * @returns The players that has the most meeples on this feature.
   */
  winners(): Player[] {
    const counts = new Map<Player, number>();
    for (const { player } of this.meeples) {
      counts.set(player, (counts.get(player) ?? 0) + 1);
    }

    const max = Math.max(...counts.values());
    return [...counts]
      .filter(([, count]) => count === max)
      .map(([player]) => player);
  }

  /**
   * @returns Total score of this feature.
   */
  abstract score(): number;
}

export default Feature;
