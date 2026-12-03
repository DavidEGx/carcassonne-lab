import { expect, test } from "vitest";
import { syntheticReplay } from "./syntheticReplay.fixture";
import { replayGame } from "./GameReplay";
import { reviewScoreHistory } from "./reviewScoreHistory";
import Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";
import { MOVEMENT_PARTS } from "./constants";

test("score history matches awarded replay points, including endgame, independently of cursor", () => {
  const document = syntheticReplay();
  const scores = reviewScoreHistory(document).realized;
  expect(scores).toHaveLength(document.movements.length + 1);
  expect(scores[0]).toEqual([0, 0]);
  for (const move of [1, 20, 50, 70, document.movements.length]) {
    const { game } = replayGame({
      ...document,
      position: move * MOVEMENT_PARTS,
    });
    expect(scores[move]).toEqual(game.players.map((player) => player.score));
  }
  expect(reviewScoreHistory({ ...document, position: 100 }).realized).toEqual(
    scores,
  );
});

test("final discarded draw settles the last graph sample without adding a move", () => {
  const document = syntheticReplay();
  const impossible = new Tile({
    id: 100,
    type: 1,
    code: "XXXX",
    cells: Array.from({ length: 5 }, () =>
      Array.from({ length: 5 }, () => "X1"),
    ) as Tile["cells"],
  });
  const withDiscard = {
    ...document,
    stack: [...document.stack, impossible],
    discardPositions: [document.movements.length],
  };
  const scores = reviewScoreHistory(withDiscard).realized;
  expect(scores).toHaveLength(document.movements.length + 1);
  expect(scores[scores.length - 1]).toEqual(
    reviewScoreHistory(document).realized[document.movements.length],
  );
});

test("an empty game has a zero-score starting sample", () => {
  expect(
    reviewScoreHistory({
      version: 0,
      position: 0,
      movements: [],
      discardPositions: [],
      stack: [TileFactory.get(36), TileFactory.get(1)],
      players: [
        { name: "One", color: "red" },
        { name: "Two", color: "blue" },
      ],
    }),
  ).toEqual({ finished: false, realized: [[0, 0]], total: [[0, 0]] });
});

test("projected totals include unfinished points and converge with awarded scores at game end", () => {
  const document = syntheticReplay();
  const history = reviewScoreHistory(document);
  expect(history.finished).toBe(true);
  expect(history.total[70]).toEqual([32, 42]);
  expect(history.total[70]).not.toEqual(history.realized[70]);
  for (const move of [1, 20, 50, 70, document.movements.length]) {
    const { game } = replayGame({
      ...document,
      position: move * MOVEMENT_PARTS,
    });
    expect(history.total[move]).toEqual(
      game.players.map((player) => player.totalScore),
    );
  }
  expect(history.total[document.movements.length]).toEqual(
    history.realized[document.movements.length],
  );
  const unfinished = reviewScoreHistory({
    ...document,
    movements: document.movements.slice(0, 70),
  });
  expect(unfinished.finished).toBe(false);
  expect(unfinished.total[70]).toEqual([32, 42]);
  expect(unfinished.total[70]).not.toEqual(unfinished.realized[70]);
});
