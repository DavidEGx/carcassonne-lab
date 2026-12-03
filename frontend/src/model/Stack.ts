import Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";
import { STARTING_TILE_ID } from "./constants";
import { shuffle } from "./shuffle";

type TileSearchType = {
  id?: number;
  tile?: Tile;
  typeId?: number;
  strId?: string;
};

class Stack {
  tiles: Tile[];
  originalTiles: Tile[];

  constructor(tiles?: Tile[]) {
    if (tiles) {
      this.tiles = tiles;
    } else {
      this.tiles = shuffle(TileFactory.getAll());

      // Put starting tile on top of the stack
      const startingTile = this.getStartingTile();
      this.draw({ tile: startingTile });
      this.tiles.unshift(startingTile);
    }

    this.originalTiles = [...this.tiles];
  }

  draw(searchParams: TileSearchType): Tile {
    const tiles = this.find(searchParams);
    if (tiles.length === 0) {
      throw new Error("Cannot find tile");
    }
    this.tiles = this.tiles.filter((t) => t.id !== tiles[0].id);
    return tiles[0];
  }

  find({ id, tile, typeId, strId }: TileSearchType): Tile[] {
    if (tile) {
      return this.tiles.filter((t) => t.id === tile.id);
    } else if (id) {
      return this.tiles.filter((t) => t.id === id);
    } else if (typeId) {
      return this.tiles.filter((t) => t.type === typeId);
    } else if (strId) {
      // TODO, draw tile when recieves something like CFFF
      return [];
    }

    // Get random tile
    return [this.tiles[Math.floor(Math.random() * this.tiles.length)]];
  }

  getStartingTile() {
    return this.find({ id: STARTING_TILE_ID })[0];
  }
}

export default Stack;
