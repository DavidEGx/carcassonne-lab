import { describe, expect, test } from "vitest";
import TileFactory from "../model/Tile/TileFactory";
import SelectedTile from "../model/Tile/SelectedTile";
import { getTurnTileSelection } from "./turnTileSelection";

function select(tile: ReturnType<typeof TileFactory.getAll>[number]) {
  return new SelectedTile({
    tile,
    col: null,
    row: null,
    rotation: null,
  });
}

describe("getTurnTileSelection", () => {
  const [drawnTile, alternativeTile] = TileFactory.getAll();

  test("does not show a stale selection outside the tile step", () => {
    expect(getTurnTileSelection(undefined, select(drawnTile))).toEqual({
      isAlternative: false,
      tile: undefined,
    });
  });

  test("falls back to the drawn tile when there is no active selection", () => {
    expect(getTurnTileSelection(drawnTile, null)).toEqual({
      isAlternative: false,
      tile: drawnTile,
    });
  });

  test("treats the drawn tile as the normal current tile", () => {
    expect(getTurnTileSelection(drawnTile, select(drawnTile))).toEqual({
      isAlternative: false,
      tile: drawnTile,
    });
  });

  test("shows and identifies an alternative selection", () => {
    expect(getTurnTileSelection(drawnTile, select(alternativeTile))).toEqual({
      isAlternative: true,
      tile: alternativeTile,
    });
  });
});
