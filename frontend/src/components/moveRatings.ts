import { MOVEMENT_PARTS } from "../model/constants";

type RatedMovePlacement = {
  col: number;
  row: number;
  rotation: number;
};

export const MOVE_RATINGS = [
  "terrible",
  "bad",
  "questionable",
  "great",
] as const;

export type MoveRating = (typeof MOVE_RATINGS)[number];

export const MOVE_RATING_SHORTCUTS: Record<string, MoveRating> = {
  "1": "terrible",
  "2": "bad",
  "3": "questionable",
  "4": "great",
};

export const MOVE_RATING_DRAG_TYPE = "application/x-carcassonne-move-rating";

export function isMoveRating(value: string): value is MoveRating {
  return MOVE_RATINGS.some((rating) => rating === value);
}

export function moveRatingForShortcut(key: string): MoveRating | undefined {
  return MOVE_RATING_SHORTCUTS[key];
}

export function toggleMoveRating(
  currentRating: MoveRating | undefined,
  requestedRating: MoveRating,
): MoveRating | null {
  return currentRating === requestedRating ? null : requestedRating;
}

export function commonMovePlacementPrefixLength(
  previousMoves: RatedMovePlacement[],
  nextMoves: RatedMovePlacement[],
): number {
  const comparableMoves = Math.min(previousMoves.length, nextMoves.length);
  let index = 0;

  while (
    index < comparableMoves &&
    previousMoves[index].col === nextMoves[index].col &&
    previousMoves[index].row === nextMoves[index].row &&
    previousMoves[index].rotation === nextMoves[index].rotation
  ) {
    index += 1;
  }

  return index;
}

export function currentMoveIndex(position: number): number | null {
  if (position <= 0) return null;

  return Math.floor((position - 1) / MOVEMENT_PARTS);
}
