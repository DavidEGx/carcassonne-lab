import Tile from "../model/Tile/Tile";
import SelectedTile from "../model/Tile/SelectedTile";

export type TurnTileSelection = {
  isAlternative: boolean;
  tile: Tile | undefined;
};

export function getTurnTileSelection(
  drawnTile: Tile | undefined,
  selectedTile: SelectedTile | null,
): TurnTileSelection {
  if (!drawnTile) {
    return { isAlternative: false, tile: undefined };
  }

  const tile = selectedTile?.tile ?? drawnTile;

  return {
    isAlternative: Boolean(
      selectedTile && selectedTile.tile.id !== drawnTile.id,
    ),
    tile,
  };
}
