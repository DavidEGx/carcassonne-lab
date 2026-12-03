import { describe, expect, test } from "vitest";
import Game from "./Game";
import { replayGame } from "./GameReplay";
import Stack from "./Stack";
import Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";
import { GAME_STATE } from "./constants";

function impossibleTile(id: number, edge: string) {
  const cells = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => `${edge}1`),
  ) as Tile["cells"];

  return new Tile({ id, cells, code: edge.repeat(4), type: 1 });
}

describe("discarding tiles", () => {
  test("keeps the same player and ends the game after the last tile", () => {
    const game = new Game(
      new Stack([TileFactory.get(36), impossibleTile(100, "X")]),
      ["One", "Two"],
      ["red", "blue"],
    );
    const activePlayer = game.activePlayer;
    game.players[0].finishedFeatures = { 1: 9 };
    game.players[0].unfinishedFeatures = { 2: 5 };

    expect(game.board.canPlaceTileAnywhere(game.stack.tiles[0])).toBe(false);
    game.discardTile();

    expect(game.activePlayer).toBe(activePlayer);
    expect(game.discardedTiles).toHaveLength(1);
    expect(game.discardPositions).toEqual([0]);
    expect(game.stack.tiles).toHaveLength(0);
    expect(game.state).toBe(GAME_STATE.GAME_OVER);
    expect(game.players[0].score).toBe(14);
    expect(game.players[0].unrealizedScore).toBe(0);
  });

  test("supports consecutive discards in one turn", () => {
    const game = new Game(
      new Stack([
        TileFactory.get(36),
        impossibleTile(100, "X"),
        impossibleTile(101, "M"),
      ]),
      ["One", "Two"],
      ["red", "blue"],
    );
    const activePlayer = game.activePlayer;

    game.discardTile();
    game.discardTile();

    expect(game.activePlayer).toBe(activePlayer);
    expect(game.discardedTiles).toHaveLength(2);
    expect(game.discardPositions).toEqual([0, 0]);
    expect(game.state).toBe(GAME_STATE.GAME_OVER);
  });

  test("replays consecutive discards without advancing the turn", () => {
    const replay = replayGame({
      version: 0,
      position: 0,
      discardPositions: [0, 0],
      stack: [
        TileFactory.get(36),
        impossibleTile(100, "X"),
        impossibleTile(101, "M"),
      ],
      movements: [],
      players: [
        { name: "One", color: "red" },
        { name: "Two", color: "blue" },
      ],
    });

    expect(replay.game.activePlayer.name).toBe("One");
    expect(replay.game.discardedTiles).toHaveLength(2);
    expect(replay.game.stack.tiles).toHaveLength(0);
    expect(replay.game.state).toBe(GAME_STATE.GAME_OVER);
  });
});
