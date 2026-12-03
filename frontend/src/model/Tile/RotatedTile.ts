import Tile from "./Tile";
import { ROTATION } from "../constants";

class RotatedTile {
  tile: Tile;
  rotation: ROTATION;
  cells: [string, string, string, string, string][] = [
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
  ];

  constructor({ tile, rotation }: { tile: Tile; rotation: ROTATION }) {
    this.tile = tile;
    this.rotation = rotation;

    this._rotate_cells();
  }

  private _rotate_cells() {
    if (this.rotation === ROTATION.NONE) {
      this.cells = this.tile.cells.map((row) => [...row]);
      return;
    }

    const n = this.cells.length;
    if (this.rotation === ROTATION.RIGHT) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          this.cells[j][n - 1 - i] = this.tile.cells[i][j];
        }
      }
      return;
    }
    if (this.rotation === ROTATION.UPSIDE) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          this.cells[n - 1 - i][n - 1 - j] = this.tile.cells[i][j];
        }
      }
      return;
    }
    if (this.rotation === ROTATION.LEFT) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          this.cells[n - 1 - j][i] = this.tile.cells[i][j];
        }
      }
      return;
    }
  }

  get topEdge() {
    return this.cells[0][2][0];
  }
  get rightEdge() {
    return this.cells[2][4][0];
  }
  get bottomEdge() {
    return this.cells[4][2][0];
  }
  get leftEdge() {
    return this.cells[2][0][0];
  }

  toString() {
    let str = "";
    for (const row of this.cells) {
      for (const cell of row) {
        switch (cell[0]) {
          case "C":
            str += "🟫";
            break;
          case "F":
            str += "🟩";
            break;
          case "R":
            str += "⬜";
            break;
          case "M":
            str += "🟪";
            break;
          case "X":
            str += "🔳";
        }
      }
      str += "\n";
    }
    return str;
  }
}

export default RotatedTile;
