import PlacedTile from "./Tile/PlacedTile";
import PlaceHolder from "./PlaceHolder";
import RotatedTile from "./Tile/RotatedTile";
import Tile from "./Tile/Tile";

const PLACEHOLDER_NAMES =
  "ABCDEFGHJKLMNPQRSTUVWXrowZabcdefghijkmnopqrstuvwxyz".split("");
const PLACEHOLDER_NAMES_BACKUP = "123456789αβγδεθλμξπφω".split("");

class Board {
  private board_size = { top: 0, right: 0, bottom: 0, left: 0 };
  board: { [key: number]: { [key: number]: PlacedTile | PlaceHolder } };
  movements: {
    placedTile: PlacedTile;
    col: number;
    row: number;
  }[];
  placeholders: {
    placeholder: PlaceHolder;
    col: number;
    row: number;
  }[];
  placeholder_names: string[];

  constructor() {
    this.movements = [];
    this.placeholders = [];
    this.board = {};
    this.placeholder_names = PLACEHOLDER_NAMES.slice(0);

    this._addPlaceHolder(0, 0);
  }

  placeTile({
    tile,
    rotation,
    row,
    col,
  }: {
    tile: Tile;
    rotation: number;
    row: number;
    col: number;
  }): PlacedTile {
    const rotatedTile = this.canPlaceTile({ tile, rotation, row, col });

    if (!rotatedTile) {
      throw new Error(`Cannot place tile \n${rotatedTile}`);
    }

    const placedTile = new PlacedTile(rotatedTile, row, col);
    this._removePlaceHolder(row, col);
    this.board[row][col] = placedTile;

    this._addPlaceHolder(row - 1, col);
    this._addPlaceHolder(row + 1, col);
    this._addPlaceHolder(row, col - 1);
    this._addPlaceHolder(row, col + 1);

    this.movements.push({ row, col, placedTile });

    if (row - 1 < this.board_size.top) this.board_size.top = row - 1;
    if (row + 1 > this.board_size.bottom) this.board_size.bottom = row + 1;
    if (col - 1 < this.board_size.left) this.board_size.left = col - 1;
    if (col + 1 > this.board_size.right) this.board_size.right = col + 1;

    return placedTile;
  }

  canPlaceTile({
    tile,
    rotation,
    row,
    col,
  }: {
    tile: Tile;
    rotation: number;
    row: number;
    col: number;
  }): RotatedTile | false {
    if (!(this.board[row][col] instanceof PlaceHolder)) {
      return false;
    }
    const rotatedTile = new RotatedTile({ tile, rotation });

    if (
      this._topTileEdge(row, col) &&
      this._topTileEdge(row, col) !== rotatedTile.topEdge
    ) {
      return false;
    }
    if (
      this._rightTileEdge(row, col) &&
      this._rightTileEdge(row, col) !== rotatedTile.rightEdge
    ) {
      return false;
    }
    if (
      this._bottomTileEdge(row, col) &&
      this._bottomTileEdge(row, col) !== rotatedTile.bottomEdge
    ) {
      return false;
    }
    if (
      this._leftTileEdge(row, col) &&
      this._leftTileEdge(row, col) !== rotatedTile.leftEdge
    ) {
      return false;
    }

    return rotatedTile;
  }

  canPlaceTileAnywhere(tile: Tile): boolean {
    return this.placeholders.some(({ col, row }) =>
      [0, 1, 2, 3].some((rotation) =>
        Boolean(this.canPlaceTile({ tile, rotation, col, row })),
      ),
    );
  }

  private _addPlaceHolder(row: number, col: number) {
    this.board[row] ||= {};
    const type = `${this._topTileEdge(row, col) || "."}${this._rightTileEdge(row, col) || "."}${this._bottomTileEdge(row, col) || "."}${this._leftTileEdge(row, col) || "."}`;

    if (this.board[row][col]) {
      if (this.board[row][col] instanceof PlaceHolder) {
        (this.board[row][col] as PlaceHolder).type = type;
      }
      return;
    }

    if (this.placeholder_names.length === 0) {
      this.placeholder_names = this.placeholder_names.concat(
        PLACEHOLDER_NAMES_BACKUP,
      );
    }

    const placeholder = new PlaceHolder({
      name: this.placeholder_names.shift() ?? "",
      type: type,
    });
    this.board[row][col] = placeholder;
    this.placeholders.push({ placeholder, row, col });
  }

  private _removePlaceHolder(row: number, col: number) {
    const placeholder = this.placeholders.filter(
      (o) => o.col === col && o.row === row,
    )[0];
    this.placeholder_names.push(placeholder.placeholder.name);
    this.placeholders = this.placeholders.filter(
      (o) => !(o.col === col && o.row === row),
    );
  }

  /*
    recalculatePlaceHolders({remainingTiles}) {
        console.time('doSomething')
        let i = 0;
        for (let ph of this.placeholders) {
            // TODO: RECALCULATE ONLY PLACEHOLDERS NEcolT TO THE TILE IT WAS PLACED
            const placeholder = ph.placeholder;

            const tiles = [];
            for (let t of remainingTiles || []) {

                for (let r of [ROTATION.NONE, ROTATION.RIGHT, ROTATION.UPSIDE, ROTATION.LEFT]) {
                    i++;
                    if (this.canPlaceTile({ tile: t, rotation: r, col: ph.col, row: ph.row})) {
                        tiles.push(t);
                        break;
                    }
                }
            }
            placeholder.tiles = tiles;
        }
        console.warn(i);
        console.timeEnd('doSomething')
    }
    */

  private _topTileEdge(row: number, col: number) {
    const tile = this.board[row - 1] && this.board[row - 1][col];
    if (tile && tile instanceof PlacedTile) {
      return tile.bottomEdge;
    }
    return false;
  }
  private _rightTileEdge(row: number, col: number) {
    const tile = this.board[row] && this.board[row][col + 1];
    if (tile && tile instanceof PlacedTile) {
      return tile.leftEdge;
    }
    return false;
  }
  private _bottomTileEdge(row: number, col: number) {
    const tile = this.board[row + 1] && this.board[row + 1][col];
    if (tile && tile instanceof PlacedTile) {
      return tile.topEdge;
    }
    return false;
  }
  private _leftTileEdge(row: number, col: number) {
    const tile = this.board[row] && this.board[row][col - 1];
    if (tile && tile instanceof PlacedTile) {
      return tile.rightEdge;
    }
    return false;
  }

  toString() {
    let str = "";

    for (let col = this.board_size.top; col <= this.board_size.bottom; col++) {
      const lines = ["", "", "", "", ""];
      for (
        let row = this.board_size.left;
        row <= this.board_size.right;
        row++
      ) {
        const cell = this.board[col][row];

        if (cell) {
          const cellStr = cell.toString().split("\n");
          for (let i = 0; i < 5; i++) {
            lines[i] += cellStr[i] + " ";
          }
        } else {
          for (let i = 0; i < 5; i++) {
            lines[i] += "⬛⬛⬛⬛⬛" + " ";
          }
        }
      }
      for (let i = 0; i < 5; i++) {
        str += lines[i] + "\n";
      }
      str += "\n";
    }
    return str;
  }
}

export default Board;
