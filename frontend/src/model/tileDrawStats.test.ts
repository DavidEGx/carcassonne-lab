import { expect, test } from "vitest";
import type { GameDocument } from "./GameDocument";
import TileFactory from "./Tile/TileFactory";
import { tileDrawStats, tileStatGroups } from "./tileDrawStats";

const document: GameDocument = {
  version: 0,
  position: 0,
  players: [
    { name: "Alice", color: "red" },
    { name: "Bob", color: "blue" },
  ],
  stack: [36, 68, 18, 21, 62, 40].map((id) => TileFactory.get(id)),
  discardPositions: [0, 1],
  movements: Array.from({ length: 3 }, () => ({
    col: 1,
    row: 0,
    rotation: 0,
    meeplePosition: 0,
  })),
};

test("the five exclusive families cover the entire base set", () => {
  const types = tileStatGroups.flatMap((group) => group.types);
  expect(new Set(types).size).toBe(types.length);
  expect([...types].sort((a, b) => a - b)).toEqual(
    Array.from({ length: 24 }, (_, index) => index + 1),
  );
  expect(
    tileStatGroups.map(
      (group) =>
        TileFactory.getAll().filter((tile) => group.types.includes(tile.type))
          .length,
    ),
  ).toEqual([6, 23, 21, 5, 17]);
  const caps = tileStatGroups.find((group) => group.id === "caps")!;
  expect(caps.tiles.map((tile) => tile.id)).toEqual(
    expect.arrayContaining([18, 21]),
  );
});

test("counts placements immediately, without counting the starting or future tiles", () => {
  expect(tileDrawStats(document, 0).totals).toEqual([0, 0]);
  const partial = tileDrawStats(document, 1);
  expect(partial.totals).toEqual([1, 0]);
  expect(partial.types[9]).toEqual([1, 0]);
  expect(partial.types[15]).toEqual([0, 0]);
  expect(partial.types[20]).toEqual([0, 0]);
  expect(tileDrawStats(document, 3).totals).toEqual([1, 0]);
  expect(tileDrawStats(document, 4).totals).toEqual([1, 1]);
  expect(tileDrawStats(document, 9).totals).toEqual([2, 1]);
});

test("discards belong to the same player as the replacement draw, at replay boundaries", () => {
  expect(tileDrawStats(document, 0).discarded).toEqual([1, 0]);
  expect(tileDrawStats(document, 1).discarded).toEqual([1, 0]);
  expect(tileDrawStats(document, 3).discarded).toEqual([1, 1]);
  expect(tileDrawStats(document, 9).types[10]).toEqual([0, 0]);
  const terminal = {
    ...document,
    stack: [...document.stack, TileFactory.get(68), TileFactory.get(72)],
    discardPositions: [0, 1, 3, 3],
  };
  expect(tileDrawStats(terminal, 8).discarded).toEqual([1, 1]);
  expect(tileDrawStats(terminal, 9).discarded).toEqual([1, 3]);
});

test("works with more than two players and empty move histories", () => {
  const threePlayers = {
    ...document,
    players: [...document.players, { name: "Carol", color: "green" }],
  };
  expect(tileDrawStats(threePlayers, 9).totals).toEqual([1, 1, 1]);
  expect(
    tileDrawStats({ ...document, movements: [], discardPositions: [] }, 0)
      .totals,
  ).toEqual([0, 0]);
});

test("counts shields on placed tiles, excluding the start, discards, and future placements", () => {
  const shieldDocument = {
    ...document,
    stack: [72, 68, 2, 21, 7, 12].map((id) => TileFactory.get(id)),
  };
  expect(tileDrawStats(shieldDocument, 0).shields).toEqual([0, 0]);
  expect(tileDrawStats(shieldDocument, 1).shields).toEqual([1, 0]);
  expect(tileDrawStats(shieldDocument, 4).shields).toEqual([1, 1]);
  expect(tileDrawStats(shieldDocument, 9).shields).toEqual([2, 1]);
});

test("luck points apply every approved tile weight and add each shield once", () => {
  // One representative of every type, including each shielded variant.
  const cases = [
    [1, 2.3],
    [3, 2.8],
    [6, 1.8],
    [8, 2.3],
    [11, 1.8],
    [13, 2.3],
    [14, 1.5],
    [16, 2],
    [18, 3],
    [21, 3],
    [26, 3],
    [29, 3],
    [32, 3],
    [35, 3.3],
    [39, 3],
    [47, 1],
    [56, 1.4],
    [60, 2.2],
    [61, 2.2],
    [65, 2],
    [67, 3.5],
    [68, 0.8],
    [71, 1.5],
    [72, 2],
  ];
  for (const [id, points] of cases) {
    const weighted = {
      ...document,
      stack: [TileFactory.get(36), TileFactory.get(id)],
      discardPositions: [],
      movements: document.movements.slice(0, 1),
    };
    expect(tileDrawStats(weighted, 1).luckPoints).toEqual([points, 0]);
    expect(tileDrawStats(weighted, 1).luckAverages).toEqual([points, null]);
  }
});

test("luck totals include extra draws while averages describe draw quality", () => {
  const equalDrawQuality = {
    ...document,
    stack: [36, 62, 63, 64].map((id) => TileFactory.get(id)),
    discardPositions: [],
  };
  expect(tileDrawStats(equalDrawQuality, 0).luckAverages).toEqual([null, null]);
  const stats = tileDrawStats(equalDrawQuality, 9);
  expect(stats.totals).toEqual([2, 1]);
  expect(stats.luckPoints).toEqual([4, 2]);
  expect(stats.luckAverages).toEqual([2, 2]);
});

test("luck excludes starting, discarded, and future tiles at each review step", () => {
  const weighted = {
    ...document,
    stack: [68, 72, 62, 21, 7, 2].map((id) => TileFactory.get(id)),
  };
  expect(tileDrawStats(weighted, 0).luckPoints).toEqual([0, 0]);
  expect(tileDrawStats(weighted, 1).luckPoints).toEqual([2, 0]);
  expect(tileDrawStats(weighted, 4).luckPoints).toEqual([2, 2.3]);
  expect(tileDrawStats(weighted, 9).luckPoints).toEqual([4.8, 2.3]);
  expect(tileDrawStats(weighted, 9).luckAverages).toEqual([2.4, 2.3]);
});
