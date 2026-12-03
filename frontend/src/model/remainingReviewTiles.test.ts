import { expect, test } from "vitest";
import { parseGamePath } from "./GameCodec";
import { replayGame } from "./GameReplay";
import { GAME_STATE } from "./constants";
import {
  remainingReviewTiles,
  stackForSelectedTile,
} from "./remainingReviewTiles";
import TileFactory from "./Tile/TileFactory";

function shortReplay() {
  return parseGamePath("0/0/xdL/122121K112b1", ["Rowan", "Sage"], []);
}

test("a short replay shows tiles missing from its encoded stack", () => {
  const document = shortReplay();
  const beginning = replayGame(document).game;

  expect(document.stack.map((tile) => tile.type)).toEqual([15, 16, 17, 12]);
  expect(beginning.stack.tiles).toHaveLength(3);
  expect(remainingReviewTiles(beginning)).toHaveLength(71);
  expect(
    remainingReviewTiles(beginning).filter((tile) => tile.type === 1),
  ).toHaveLength(1);

  const afterMoves = replayGame({ ...document, position: 6 }).game;
  expect(remainingReviewTiles(afterMoves)).toHaveLength(69);

  const omittedTile = remainingReviewTiles(beginning).find(
    (tile) => tile.type === 1,
  );
  expect(omittedTile).toBeDefined();
  const { stack } = stackForSelectedTile(document, beginning, omittedTile!);
  expect(stack).toHaveLength(TileFactory.getAll().length);
  expect(stack[0]).toBe(document.stack[0]);
  expect(stack[1]).toBe(omittedTile);
  expect(new Set(stack.map((tile) => tile.id)).size).toBe(stack.length);
});

test("a finished short replay can continue with an omitted tile", () => {
  const document = shortReplay();
  const finalPosition = document.movements.length * 3;
  const game = replayGame({ ...document, position: finalPosition }).game;
  expect(game.state).toBe(GAME_STATE.GAME_OVER);

  const tile = remainingReviewTiles(game).find((candidate) =>
    game.board.canPlaceTileAnywhere(candidate),
  );
  expect(tile).toBeDefined();
  const placement = game.board.placeholders
    .flatMap(({ row, col }) =>
      [0, 1, 2, 3].map((rotation) => ({ row, col, rotation })),
    )
    .find((position) => game.board.canPlaceTile({ tile: tile!, ...position }));
  expect(placement).toBeDefined();

  const extended = replayGame({
    ...document,
    stack: stackForSelectedTile(document, game, tile!).stack,
    position: finalPosition + 3,
    movements: [...document.movements, { ...placement!, meeplePosition: 0 }],
  }).game;
  expect(extended.board.movements).toHaveLength(document.movements.length + 2);
  expect(remainingReviewTiles(extended)).toHaveLength(
    TileFactory.getAll().length - document.movements.length - 2,
  );
});

test("a complete stack keeps its order when drawing the next tile", () => {
  const document = shortReplay();
  const fullDocument = {
    ...document,
    stack: [
      document.stack[0],
      ...TileFactory.getAll().filter(
        (tile) => tile.id !== document.stack[0].id,
      ),
    ],
    movements: [],
  };
  const game = replayGame(fullDocument).game;
  const result = stackForSelectedTile(fullDocument, game, game.stack.tiles[0]);
  expect(result.stack).toBe(fullDocument.stack);
  expect(result.usesManualTile).toBe(false);
});
