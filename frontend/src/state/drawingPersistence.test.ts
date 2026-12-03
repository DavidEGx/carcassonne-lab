import { describe, expect, it } from "vitest";
import type { DrawingAnnotation } from "../components/drawingAnnotations";
import type { GameDocument } from "../model/GameDocument";
import TileFactory from "../model/Tile/TileFactory";
import {
  drawingStorageKey,
  loadDrawingState,
  saveDrawingState,
} from "./drawingPersistence";

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

function gameDocument(overrides: Partial<GameDocument> = {}): GameDocument {
  return {
    version: 0,
    position: 0,
    discardPositions: [],
    stack: TileFactory.getAll().slice(0, 4),
    movements: [
      { col: 1, row: 0, rotation: 0, meeplePosition: 0 },
      { col: 1, row: 1, rotation: 1, meeplePosition: 3 },
    ],
    players: [
      { name: "Pepe", color: "red" },
      { name: "Paco", color: "blue" },
    ],
    ...overrides,
  };
}

const arrow: DrawingAnnotation = {
  id: "arrow-1",
  type: "arrow",
  color: "#d5423d",
  from: { x: 10, y: 20 },
  to: { x: 30, y: 40 },
};

const bentArrow: DrawingAnnotation = {
  ...arrow,
  id: "arrow-bent",
  bend: { x: 24, y: 13 },
};

const bentCorrection: DrawingAnnotation = {
  id: "correction-bent",
  type: "correction",
  color: "#3478c7",
  from: { x: 10, y: 20 },
  bend: { x: 24, y: 13 },
  to: { x: 30, y: 40 },
  subject: "tile",
};

describe("drawingStorageKey", () => {
  it("keeps the same drawing key when a player changes outfit", () => {
    const game = gameDocument();
    const players = game.players.map((player, index) =>
      index === 0 ? { ...player, color: `${player.color}.white` } : player,
    );
    expect(drawingStorageKey({ ...game, players })).toBe(
      drawingStorageKey(game),
    );
  });

  it("identifies the review independently of its current replay position", () => {
    expect(drawingStorageKey(gameDocument({ position: 0 }))).toBe(
      drawingStorageKey(gameDocument({ position: 5 })),
    );
  });

  it("gives a fork with different movements its own key", () => {
    const original = gameDocument();
    const fork = gameDocument({
      movements: [
        original.movements[0],
        { col: -1, row: 1, rotation: 2, meeplePosition: 0 },
      ],
    });

    expect(drawingStorageKey(fork)).not.toBe(drawingStorageKey(original));
  });

  it("includes player identity in the review key", () => {
    expect(
      drawingStorageKey(
        gameDocument({ players: [{ name: "Ada", color: "green" }] }),
      ),
    ).not.toBe(drawingStorageKey(gameDocument()));
  });
});

describe("drawing persistence", () => {
  it("round trips annotations and move ratings", () => {
    const storage = new MemoryStorage();
    const state = {
      annotations: [arrow, bentArrow, bentCorrection],
      moveRatings: { 0: "great" as const, 2: "questionable" as const },
    };

    expect(saveDrawingState("review", state, storage)).toBe(true);
    expect(loadDrawingState("review", storage)).toEqual(state);
  });

  it("uses the most recent save when two tabs write the same review", () => {
    const storage = new MemoryStorage();
    saveDrawingState(
      "review",
      { annotations: [arrow], moveRatings: {} },
      storage,
    );
    saveDrawingState(
      "review",
      { annotations: [], moveRatings: { 1: "bad" } },
      storage,
    );

    expect(loadDrawingState("review", storage)).toEqual({
      annotations: [],
      moveRatings: { 1: "bad" },
    });
  });

  it("removes an empty review instead of retaining stale drawings", () => {
    const storage = new MemoryStorage();
    saveDrawingState(
      "review",
      { annotations: [arrow], moveRatings: {} },
      storage,
    );

    expect(
      saveDrawingState("review", { annotations: [], moveRatings: {} }, storage),
    ).toBe(true);
    expect(loadDrawingState("review", storage)).toEqual({
      annotations: [],
      moveRatings: {},
    });
  });

  it("ignores malformed or unsupported stored data", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      "review",
      JSON.stringify({
        version: 99,
        annotations: [arrow],
        moveRatings: {},
      }),
    );

    expect(loadDrawingState("review", storage)).toEqual({
      annotations: [],
      moveRatings: {},
    });

    storage.setItem("review", "not json");
    expect(loadDrawingState("review", storage)).toEqual({
      annotations: [],
      moveRatings: {},
    });
  });

  it("reports storage write failures without throwing", () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("Quota exceeded");
      },
      removeItem: () => {},
    };

    expect(
      saveDrawingState(
        "review",
        { annotations: [arrow], moveRatings: {} },
        storage,
      ),
    ).toBe(false);
  });
});
