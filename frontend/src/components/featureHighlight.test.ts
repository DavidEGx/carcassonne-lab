import { describe, expect, it } from "vitest";
import Game from "../model/Game";
import Stack from "../model/Stack";
import TileFactory from "../model/Tile/TileFactory";
import { ROTATION } from "../model/constants";
import { BOARD_ORIGIN, TILE_SIZE } from "./board/boardLayout";
import {
  featureHighlightAtPoint,
  featureHighlightStyle,
  resolveFeatureHighlight,
} from "./featureHighlight";

function gameWithRoadLength(length: 1 | 2) {
  const tiles = TileFactory.getAll();
  const first = tiles.find((tile) => tile.id === 36)!;
  const second = tiles.find((tile) => tile.id === 37)!;
  const game = new Game(new Stack([first, second]), [], []);

  if (length === 2) {
    game.placeTile({
      tile: second,
      rotation: ROTATION.NONE,
      col: 1,
      row: 0,
    });
  }

  return game;
}

describe("feature highlights", () => {
  it("uses the current meeple majority for automatic highlights", () => {
    const game = gameWithRoadLength(1);
    const road = game.featureManager.features.find(
      (feature) => feature.meepleClass() === "thief",
    );
    if (!road) throw new Error("Expected a road feature");
    road.meeples.push(
      game.players[0].meeples[0],
      game.players[0].meeples[1],
      game.players[1].meeples[0],
    );

    const highlight = featureHighlightAtPoint(game, {
      x: BOARD_ORIGIN + TILE_SIZE / 2,
      y: BOARD_ORIGIN + TILE_SIZE / 2,
    });

    expect(highlight?.majorityColors).toEqual(["red"]);
    expect(
      featureHighlightStyle({
        id: "automatic-road",
        type: "feature",
        color: "#ffffff",
        ...highlight!,
      }),
    ).toEqual({ color: "var(--red-player-color)", stripeColors: [] });
  });

  it("uses every tied majority color as stripes", () => {
    const common = {
      id: "automatic-feature",
      type: "feature" as const,
      color: "#ffffff",
      anchor: { x: 0, y: 0 },
      cells: [],
      majorityColors: ["red", "blue"],
      score: 0,
    };

    expect(
      featureHighlightStyle({ ...common, featureKind: "standard" }),
    ).toEqual({
      color: "var(--red-player-color)",
      stripeColors: ["var(--red-player-color)", "var(--blue-player-color)"],
    });
  });

  it("uses a solid majority color for fields without a tie", () => {
    const style = featureHighlightStyle({
      id: "automatic-field",
      type: "feature",
      color: "#ffffff",
      anchor: { x: 0, y: 0 },
      cells: [],
      featureKind: "field",
      majorityColors: ["green"],
      score: 0,
    });

    expect(style.color).toBe("var(--green-player-color)");
    expect(style.stripeColors).toEqual([]);
  });

  it("keeps an explicitly selected color solid even when there is a tie", () => {
    expect(
      featureHighlightStyle({
        id: "picked-color-feature",
        type: "feature",
        color: "#d5423d",
        anchor: { x: 0, y: 0 },
        cells: [],
        featureKind: "field",
        majorityColors: ["red", "blue"],
        score: 0,
      }),
    ).toEqual({ color: "#d5423d", stripeColors: [] });
  });

  it("uses the selected auto color when a feature has no meeples", () => {
    expect(
      featureHighlightStyle({
        id: "empty-feature",
        type: "feature",
        color: "#ffffff",
        anchor: { x: 0, y: 0 },
        cells: [],
        featureKind: "field",
        majorityColors: [],
        score: 0,
      }),
    ).toEqual({ color: "#ffffff", stripeColors: [] });
  });

  it("expands, shrinks, and updates its score with the current game", () => {
    const oneTileGame = gameWithRoadLength(1);
    const twoTileGame = gameWithRoadLength(2);
    const initial = featureHighlightAtPoint(oneTileGame, {
      x: BOARD_ORIGIN + TILE_SIZE / 2,
      y: BOARD_ORIGIN + TILE_SIZE / 2,
    });
    if (!initial) throw new Error("Expected the starting road feature");
    expect(initial.featureKind).toBe("road");

    const annotation = {
      id: "road-highlight",
      type: "feature" as const,
      color: "yellow",
      ...initial,
    };

    const expanded = resolveFeatureHighlight(twoTileGame, annotation);
    expect(expanded).toMatchObject({ score: 2 });
    expect(expanded?.cells).toHaveLength(10);

    const shrunk = resolveFeatureHighlight(oneTileGame, annotation);
    expect(shrunk).toMatchObject({ score: 1 });
    expect(shrunk?.cells).toHaveLength(5);
  });

  it("temporarily hides a highlight whose anchor tile is not on the board", () => {
    const oneTileGame = gameWithRoadLength(1);
    const twoTileGame = gameWithRoadLength(2);
    const secondTileRoad = featureHighlightAtPoint(twoTileGame, {
      x: BOARD_ORIGIN + TILE_SIZE * 1.5,
      y: BOARD_ORIGIN + TILE_SIZE / 2,
    });
    if (!secondTileRoad) throw new Error("Expected the extended road feature");

    expect(
      resolveFeatureHighlight(oneTileGame, {
        id: "future-road-highlight",
        type: "feature",
        color: "yellow",
        ...secondTileRoad,
      }),
    ).toBeNull();
  });
});
