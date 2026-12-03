import { describe, expect, test } from "vitest";
import Game from "./Game";
import Stack from "./Stack";
import TileFactory from "./Tile/TileFactory";
import { GAME_STATE, ROTATION } from "./constants";

function createGameWithOneTileLeft() {
  return new Game(
    new Stack([TileFactory.get(36), TileFactory.get(1)]),
    ["One", "Two"],
    ["red", "blue"],
  );
}

function placeLastTile(game: Game) {
  const tile = game.stack.tiles[0];
  if (!tile) throw new Error("Expected a tile to place");

  for (const { col, row } of game.board.placeholders) {
    for (const rotation of [
      ROTATION.NONE,
      ROTATION.RIGHT,
      ROTATION.UPSIDE,
      ROTATION.LEFT,
    ]) {
      if (game.board.canPlaceTile({ tile, rotation, col, row })) {
        return game.placeTile({ tile, rotation, col, row });
      }
    }
  }

  throw new Error("Expected the final tile to be placeable");
}

describe("endgame scoring", () => {
  test("settles unfinished scores after the final tile's meeple decision", () => {
    const game = createGameWithOneTileLeft();
    const [one, two] = game.players;
    one.finishedFeatures = { 1: 12 };
    one.unfinishedFeatures = { 2: 4 };
    two.finishedFeatures = { 3: 9 };
    two.unfinishedFeatures = { 4: 6 };

    const lastTile = placeLastTile(game);

    expect(game.stack.tiles).toHaveLength(0);
    expect(one.score).toBe(12);
    expect(one.totalScore).toBe(16);
    expect(two.score).toBe(9);
    expect(two.totalScore).toBe(15);

    game.placeMeeple(lastTile, 0);
    expect(game.state).toBe(GAME_STATE.SCORING);
    expect(one.score).toBe(12);
    expect(one.unrealizedScore).toBe(4);

    game.score();

    expect(game.state).toBe(GAME_STATE.GAME_OVER);
    expect(one.score).toBe(16);
    expect(one.unrealizedScore).toBe(0);
    expect(two.score).toBe(15);
    expect(two.unrealizedScore).toBe(0);
  });
});
