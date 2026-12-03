import { describe, expect, test } from "vitest";
import Game from "./Game";
import GameFactory from "./GameFactory";
import Stack from "./Stack";
import { ROTATION } from "./constants";
import Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";

type Movement = {
  tile: Tile;
  rotation: number;
  col: number;
  row: number;
};

function createOrderedGame() {
  const tiles = TileFactory.getAll();
  const startingTile = tiles.find((tile) => tile.id === 36);
  if (!startingTile) throw new Error("Starting tile not found");

  return new Game(
    new Stack([startingTile, ...tiles.filter((tile) => tile.id !== 36)]),
    [],
    [],
  );
}

function findForkMovement(game: Game): Movement {
  const topTile = game.stack.tiles[0];
  const forkTiles = game.stack.tiles.filter((tile) => tile.id !== topTile.id);

  for (const { col, row } of game.board.placeholders) {
    for (const tile of forkTiles) {
      for (const rotation of [
        ROTATION.NONE,
        ROTATION.RIGHT,
        ROTATION.UPSIDE,
        ROTATION.LEFT,
      ]) {
        if (game.board.canPlaceTile({ tile, rotation, col, row })) {
          return { tile, rotation, col, row };
        }
      }
    }
  }

  throw new Error("No fork tile placement found");
}

describe("GameFactory", () => {
  test("replays meeples with default colors when an imported URL has empty colors", () => {
    const game = createOrderedGame();
    const tile = game.stack.tiles[0];
    const movement = game.board.placeholders
      .flatMap(({ col, row }) =>
        [ROTATION.NONE, ROTATION.RIGHT, ROTATION.UPSIDE, ROTATION.LEFT].map(
          (rotation) => ({ tile, col, row, rotation }),
        ),
      )
      .find((candidate) => game.board.canPlaceTile(candidate));
    if (!movement) throw new Error("Expected a legal tile placement");
    const placedTile = game.placeTile(movement);
    const position = Number(Object.keys(game.availableMeepleSpots)[0]);
    game.placeMeeple(placedTile, position);
    const path = GameFactory.serialize(game, 2);

    const replayed = GameFactory.deserialize(path, ["Alice", "Bob"], ["", ""]);

    expect(
      replayed.players.map(({ name, color }) => ({ name, color })),
    ).toEqual([
      { name: "Alice", color: "red" },
      { name: "Bob", color: "blue" },
    ]);
    expect(
      replayed.board.movements[1].placedTile.meeple?.meeple.player.color,
    ).toBe("red");
  });

  test("creates players with distinct fallback colors when colors are incomplete", () => {
    const game = new Game(new Stack(), ["Alice", "Bob", "Carol"], ["", "red"]);

    expect(game.players.map(({ color }) => color)).toEqual([
      "blue",
      "red",
      "green",
    ]);
  });

  test("serializes a fork with the manually selected tile as the next stack tile", () => {
    const game = createOrderedGame();
    const movement = findForkMovement(game);
    const serializedGame = GameFactory.serialize(game, 1, movement);
    const [version, , stackStr, gameStr] = serializedGame.split("/");

    const forkAtPlacement = GameFactory.deserialize(
      `${version}/0/${stackStr}/${gameStr}`,
      [],
      [],
    );
    expect(forkAtPlacement.stack.tiles[0].type).toBe(movement.tile.type);

    const replayedFork = GameFactory.deserialize(serializedGame, [], []);
    expect(
      replayedFork.board.movements[1].placedTile.rotatedTile.tile.type,
    ).toBe(movement.tile.type);
  });
});
