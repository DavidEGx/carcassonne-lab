import { MOVEMENT_PARTS } from "./constants";
import type { GameDocument } from "./GameDocument";

/**
 * Replaces the meeple decision for one move and forks the game at that point.
 * Tile draws before and after the fork retain their original order.
 */
export function forkAtMeeplePlacement(
  document: GameDocument,
  movementIndex: number,
  meeplePosition: number,
): GameDocument {
  const movement = document.movements[movementIndex];
  if (!movement) {
    throw new Error(`Movement ${movementIndex + 1} does not exist`);
  }

  return {
    ...document,
    position: (movementIndex + 1) * MOVEMENT_PARTS,
    discardPositions: document.discardPositions.filter(
      (discardPosition) => discardPosition <= movementIndex,
    ),
    movements: [
      ...document.movements.slice(0, movementIndex),
      { ...movement, meeplePosition },
    ],
  };
}
