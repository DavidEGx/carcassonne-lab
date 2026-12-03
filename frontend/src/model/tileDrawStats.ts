import { getTileLuckWeight } from "@carcassonne-lab/shared";
import type { GameDocument } from "./GameDocument";
import TileFactory from "./Tile/TileFactory";
import { MOVEMENT_PARTS } from "./constants";

// Every base-game type belongs to exactly one family. Roads and shields do not
// move a city tile into another family; disconnected city sections are caps.
export const tileStatGroups = [
  { id: "cloisters", label: "Cloisters", types: [20, 21] },
  {
    id: "caps",
    label: "City caps",
    types: [11, 12, 13, 14, 15, 9, 10],
  },
  {
    id: "cities",
    label: "City other",
    types: [1, 2, 3, 4, 5, 6, 7, 8, 22, 23, 24],
  },
  { id: "crossroads", label: "Crossroads", types: [18, 19] },
  { id: "roads", label: "Roads", types: [16, 17] },
].map((group) => ({
  ...group,
  tiles: group.types.map((type) =>
    [...TileFactory.getAll()].reverse().find((tile) => tile.type === type)!,
  ),
}));

/** Count only placements and discards already visible at this review position. */
export function tileDrawStats(document: GameDocument, position: number) {
  const playerCount = document.players.length;
  const types = Array.from({ length: 25 }, () =>
    Array<number>(playerCount).fill(0),
  );
  const totals = Array<number>(playerCount).fill(0);
  const discarded = Array<number>(playerCount).fill(0);
  const shields = Array<number>(playerCount).fill(0);
  const luckPoints = Array<number>(playerCount).fill(0);
  const placedMoves = Math.min(
    document.movements.length,
    Math.ceil(Math.max(0, position) / MOVEMENT_PARTS),
  );
  if (!playerCount)
    return {
      types,
      totals,
      discarded,
      shields,
      placedMoves,
      luckPoints,
      luckAverages: [],
    };

  let stackIndex = 1; // Never attribute the starting tile to a player.
  let discardIndex = 0;
  for (let move = 0; move <= placedMoves; move++) {
    const player = move % playerCount;
    while (document.discardPositions[discardIndex] === move) {
      // At a move boundary replay has already applied that turn's discards.
      if (move * MOVEMENT_PARTS <= position && document.stack[stackIndex]) {
        discarded[player]++;
      }
      stackIndex++;
      discardIndex++;
    }
    if (move === placedMoves) break;
    const tile = document.stack[stackIndex++];
    if (tile) {
      types[tile.type][player]++;
      totals[player]++;
      if (tile.shield) shields[player]++;
      luckPoints[player] += getTileLuckWeight(tile.type, tile.shield);
    }
  }
  return {
    types,
    totals,
    discarded,
    shields,
    placedMoves,
    luckPoints,
    luckAverages: luckPoints.map((points, player) =>
      totals[player] ? points / totals[player] : null,
    ),
  };
}
