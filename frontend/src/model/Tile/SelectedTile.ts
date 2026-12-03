import Tile from "./Tile";

type SelectedTileArgs = {
  tile: Tile;
  col: number | null;
  row: number | null;
  rotation: number | null;
};

class SelectedTile {
  tile: Tile;
  col: number | null;
  row: number | null;
  rotation: number | null;

  constructor({ tile, col, row, rotation }: SelectedTileArgs) {
    this.tile = tile;
    this.col = col;
    this.row = row;
    this.rotation = rotation;
  }
}

export default SelectedTile;
