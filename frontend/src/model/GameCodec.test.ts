import { describe, expect, test } from "vitest";
import {
  decodeMovement,
  decodeMovements,
  decodeStack,
  encodeMovement,
  encodeMovements,
  encodeStack,
  formatGamePath,
  parseGamePath,
} from "./GameCodec";
import GameLoadError from "./GameLoadError";
import { ROTATION } from "./constants";
import TileFactory from "./Tile/TileFactory";

describe("GameCodec", () => {
  const gameOrderedTiles = () => {
    const tiles = TileFactory.getAll();
    const startingTile = tiles.find((tile) => tile.id === 36);
    if (!startingTile) throw new Error("Starting tile not found");

    return [startingTile, ...tiles.filter((tile) => tile.id !== 36)];
  };

  test("round trips stack tile types", () => {
    const tiles = gameOrderedTiles();
    const encoded = encodeStack(tiles);
    const decoded = decodeStack(encoded);

    expect(decoded.map((tile) => tile.type)).toEqual(
      tiles.map((tile) => tile.type),
    );
  });

  test("round trips signed movement coordinates", () => {
    const movement = {
      col: -3,
      row: 2,
      rotation: ROTATION.LEFT,
      meeplePosition: 4,
    };

    expect(decodeMovement(encodeMovement(movement), 0)).toEqual(movement);
  });

  test("round trips a game path", () => {
    const stack = gameOrderedTiles().slice(0, 4);
    const movements = [
      {
        col: 1,
        row: 0,
        rotation: ROTATION.RIGHT,
        meeplePosition: 0,
      },
      {
        col: -1,
        row: -2,
        rotation: ROTATION.UPSIDE,
        meeplePosition: 3,
      },
    ];
    const path = formatGamePath({
      version: 0,
      position: 5,
      discardPositions: [0, 0, 1],
      stack,
      movements,
      players: [
        { name: "Pepe", color: "red" },
        { name: "Paco", color: "blue" },
      ],
    });

    const parsed = parseGamePath(path, ["Pepe", "Paco"], ["red", "blue"]);

    expect(parsed.version).toBe(0);
    expect(parsed.position).toBe(5);
    expect(parsed.discardPositions).toEqual([0, 0, 1]);
    expect(parsed.stack.map((tile) => tile.type)).toEqual(
      stack.map((tile) => tile.type),
    );
    expect(parsed.movements).toEqual(
      decodeMovements(encodeMovements(movements)),
    );
    expect(parsed.players).toEqual([
      { name: "Pepe", color: "red" },
      { name: "Paco", color: "blue" },
    ]);
  });

  test("rejects malformed paths", () => {
    expect(() => parseGamePath("x/0/abc/", [], [])).toThrow(
      "Invalid game version",
    );
    expect(() => parseGamePath("0/x/abc/", [], [])).toThrow(
      "Invalid game position",
    );
    expect(() => parseGamePath("0/0.1/abc/", [], [])).toThrow(
      "Invalid discard position",
    );
    expect(() => parseGamePath("0/0/*/", [], [])).toThrow(
      "Invalid stack character",
    );
    expect(() => parseGamePath("0/0/abc/123", [], [])).toThrow(
      "Invalid game string length",
    );

    try {
      parseGamePath("0/x/abc/", [], []);
      throw new Error("Expected parseGamePath to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(GameLoadError);
      expect((error as GameLoadError).code).toBe("invalid-position");
    }
  });

  test.each([
    { supplied: [], expected: ["red", "blue", "green"] },
    { supplied: [""], expected: ["red", "blue", "green"] },
    { supplied: ["", " ", ""], expected: ["red", "blue", "green"] },
    { supplied: ["", "red"], expected: ["blue", "red", "green"] },
    { supplied: ["green", "", "blue"], expected: ["green", "red", "blue"] },
  ])(
    "fills missing colors while preserving names and supplied colors: $supplied",
    ({ supplied, expected }) => {
      const path = `0/0/${encodeStack(gameOrderedTiles())}/`;
      const parsed = parseGamePath(path, ["One", "Two", "Three"], supplied);

      expect(parsed.players).toEqual(
        ["One", "Two", "Three"].map((name, idx) => ({
          name,
          color: expected[idx],
        })),
      );
    },
  );
});
