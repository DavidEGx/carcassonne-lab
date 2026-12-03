import { describe, expect, test } from "vitest";
import TileFactory from "./Tile/TileFactory";
import type { GameDocument } from "./GameDocument";
import { forkAtMeeplePlacement } from "./GameDocumentEdits";

function document(): GameDocument {
  return {
    version: 0,
    position: 4,
    discardPositions: [0, 1, 3],
    stack: TileFactory.getAll().slice(0, 8),
    movements: [
      { col: 1, row: 0, rotation: 0, meeplePosition: 0 },
      { col: 1, row: 1, rotation: 1, meeplePosition: 2 },
      { col: 0, row: 1, rotation: 2, meeplePosition: 3 },
      { col: -1, row: 1, rotation: 3, meeplePosition: 4 },
    ],
    players: [
      { name: "Ada", color: "red" },
      { name: "Grace", color: "blue" },
    ],
  };
}

describe("forkAtMeeplePlacement", () => {
  test("changes the meeple and removes the entire later timeline", () => {
    const original = document();
    const fork = forkAtMeeplePlacement(original, 1, 5);

    expect(fork.movements).toEqual([
      original.movements[0],
      { ...original.movements[1], meeplePosition: 5 },
    ]);
    expect(fork.position).toBe(6);
    expect(fork.discardPositions).toEqual([0, 1]);
  });

  test("does not reorder or reshuffle the stack", () => {
    const original = document();
    const fork = forkAtMeeplePlacement(original, 1, 0);

    expect(fork.stack).toBe(original.stack);
    expect(fork.stack.map((tile) => tile.id)).toEqual(
      original.stack.map((tile) => tile.id),
    );
  });
});
