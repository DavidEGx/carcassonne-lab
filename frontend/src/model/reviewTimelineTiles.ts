import type { GameDocument } from "./GameDocument";
import { MOVEMENT_PARTS } from "./constants";

/** Match recorded placements to their drawn tiles, skipping discarded draws. */
export function reviewTimelineTiles(
  document:
    | GameDocument
    | Pick<GameDocument, "stack" | "movements" | "discardPositions">,
) {
  const tiles: Array<{
    tile: GameDocument["stack"][number];
    rotation: number;
    position: number;
    played: boolean;
  }> = [];
  let stackIndex = 1; // The starting tile is already on the board.
  let discardIndex = 0;

  for (let moveIndex = 0; moveIndex < document.movements.length; moveIndex++) {
    while (document.discardPositions[discardIndex] === moveIndex) {
      stackIndex++;
      discardIndex++;
    }

    const tile = document.stack[stackIndex++];
    if (tile) {
      tiles.push({
        tile,
        rotation: document.movements[moveIndex].rotation,
        position: (moveIndex + 1) * MOVEMENT_PARTS,
        played: true,
      });
    }
  }

  let nextMoveIndex = document.movements.length;
  while (stackIndex < document.stack.length) {
    while (document.discardPositions[discardIndex] === nextMoveIndex) {
      stackIndex++;
      discardIndex++;
    }

    const tile = document.stack[stackIndex++];
    if (tile) {
      tiles.push({
        tile,
        rotation: 0,
        position: (nextMoveIndex + 1) * MOVEMENT_PARTS,
        played: false,
      });
      nextMoveIndex++;
    }
  }

  return tiles;
}
