import Player from "../Player";
import PlacedTile from "../Tile/PlacedTile";
import Feature from "./Feature";

class MonasteryFeature extends Feature {
  private _finished = false;

  meepleClass(): string {
    return "priest";
  }

  finished(): boolean {
    if (this._finished) return true;
    if (this.score() === 9) {
      this._finished = true;
      return true;
    }
    return false;
  }

  /**
   * Get the score for this monastery:
   *  - One point for the tile the monastery is in.
   *  - One point for each adjacent tile.
   *
   * @returns Score this monastery is worth.
   */
  score(): number {
    if (this._finished) return 9;
    let score = 0;
    const row = Object.keys(this.tiles).map(Number)[0];
    const col = Object.keys(this.tiles[row]).map(Number)[0];
    const board = this.board.board;

    for (const rowOffset of [-1, 0, 1]) {
      for (const colOffset of [-1, 0, 1]) {
        const r = row + rowOffset;
        const c = col + colOffset;
        if (board[r] && board[r][c] && board[r][c] instanceof PlacedTile) {
          score++;
        }
      }
    }
    return score;
  }

  winners(): Player[] {
    if (this.meeples.length === 0) return [];
    return [this.meeples[0].player];
  }
}

export default MonasteryFeature;
