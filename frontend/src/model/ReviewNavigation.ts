import { MOVEMENT_PARTS } from "./constants";

export function moveReviewPosition(
  currentPosition: number,
  direction: -1 | 1,
  step: number,
  lastPosition: number,
) {
  let nextPosition = currentPosition + direction * step;

  // Scoring happens automatically after the meeple decision, so review
  // controls skip that position just like normal play does.
  if (nextPosition % MOVEMENT_PARTS === MOVEMENT_PARTS - 1) {
    nextPosition += direction;
  }

  return Math.max(0, Math.min(nextPosition, lastPosition));
}

export function moveReviewMovePosition(
  currentPosition: number,
  direction: -1 | 1,
  lastPosition: number,
) {
  const movement =
    direction === 1
      ? Math.floor(currentPosition / MOVEMENT_PARTS) + 1
      : Math.ceil(currentPosition / MOVEMENT_PARTS) - 1;
  const nextPosition = movement * MOVEMENT_PARTS;

  return Math.max(0, Math.min(nextPosition, lastPosition));
}

export function reviewMovementPosition(input: string | null) {
  if (input === null || input.trim() === "") return null;

  const movement = Number(input);
  if (!Number.isInteger(movement) || movement < 1) return null;

  return (movement - 1) * MOVEMENT_PARTS;
}

export function reviewMovementNumber(position: number) {
  return Math.floor(position / MOVEMENT_PARTS) + 1;
}
