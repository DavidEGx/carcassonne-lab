import { expect, test } from "vitest";
import TileFactory from "./Tile/TileFactory";
import { reviewTimelineTiles } from "./reviewTimelineTiles";

test("timeline pairs each placed move with its drawn tile across discards", () => {
  const stack = [36, 1, 2, 3, 4, 5, 6].map((id) => TileFactory.get(id));
  const timeline = reviewTimelineTiles({
    version: 0,
    position: 3,
    discardPositions: [0, 2, 2, 3],
    stack,
    movements: [
      { col: 1, row: 0, rotation: 1, meeplePosition: 0 },
      { col: 2, row: 0, rotation: 2, meeplePosition: 0 },
      { col: 3, row: 0, rotation: 3, meeplePosition: 0 },
    ],
    players: [],
  });

  expect(
    timeline.map(({ tile, rotation, position }) => [
      tile.id,
      rotation,
      position,
    ]),
  ).toEqual([
    [2, 1, 3],
    [3, 2, 6],
    [6, 3, 9],
  ]);
});
