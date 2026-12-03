import Meeple from "../Meeple";
import PlacedMeeple from "./PlacedMeeple";
import RotatedTile from "./RotatedTile";

class PlacedTile {
  rotatedTile: RotatedTile;
  meeple: PlacedMeeple | null;
  row: number;
  col: number;

  constructor(rotatedTile: RotatedTile, row: number, col: number) {
    this.rotatedTile = rotatedTile;
    this.row = row;
    this.col = col;
    this.meeple = null;
  }

  placeMeeple(meeple: Meeple, position: number, featureId: number) {
    this.meeple = new PlacedMeeple(meeple, position, featureId);
  }

  removeMeeple() {
    if (this.meeple) {
      this.meeple.scored = true;
    }
  }

  get cells() {
    return this.rotatedTile.cells;
  }

  get topEdge() {
    return this.rotatedTile.topEdge;
  }
  get rightEdge() {
    return this.rotatedTile.rightEdge;
  }
  get bottomEdge() {
    return this.rotatedTile.bottomEdge;
  }
  get leftEdge() {
    return this.rotatedTile.leftEdge;
  }

  get meepleType(): string {
    if (!this.meeple) return "";

    for (const row of this.rotatedTile.cells) {
      for (const cell of row) {
        if (parseInt(cell[1]) === this.meeple.position) {
          switch (cell[0]) {
            case "C":
              return "knight";
            case "F":
              return "farmer";
            case "M":
              return "priest";
            case "R":
              return "thief";
            default:
              return "";
          }
        }
      }
    }
    return "";
  }

  toString() {
    return this.rotatedTile.toString();
  }
}

export default PlacedTile;
