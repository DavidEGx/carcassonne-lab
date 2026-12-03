import { expect, test } from "vitest";
import { syntheticReplay } from "../syntheticReplay.fixture";
import { replayGame } from "../GameReplay";
import {
  featureHighlightAtPoint,
  resolveVisibleAnnotations,
} from "../../components/featureHighlight";
import { BOARD_ORIGIN, TILE_SIZE } from "../../components/board/boardLayout";
import FieldFeature from "./FieldFeature";

test("every cell still points to its live feature throughout a complete replay", () => {
  const document = syntheticReplay();
  for (let position = 0; position <= 213; position++) {
    const { game } = replayGame({ ...document, position });
    const { features, featureMap } = game.featureManager;
    const liveFeatures = new Set(features);
    for (const cells of Object.values(featureMap)) {
      for (const feature of Object.values(cells)) {
        if (!liveFeatures.has(feature)) {
          throw new Error(`Stale feature reference at position ${position}`);
        }
      }
    }
    for (const feature of features) {
      for (const row of Object.values(feature.tiles)) {
        for (const { tile, cells } of Object.values(row)) {
          for (const cell of cells) {
            if (
              featureMap[tile.row * 5 + Number(cell[0])]?.[
                tile.col * 5 + Number(cell[2])
              ] !== feature
            ) {
              throw new Error(`Wrong cell ownership at position ${position}`);
            }
          }
        }
      }
    }
    if (position === 213) {
      expect(game.players.map((player) => player.score)).toEqual([32, 42]);
    }
  }
});

test("a new tile joins fields with existing meeples", () => {
  const document = { ...syntheticReplay(), position: 30 };
  const before = replayGame(document).game;
  const after = replayGame({ ...document, position: 31 }).game;
  const fieldAt = (game: typeof before, row: number, col: number) => {
    const feature = game.featureManager.featureMap[row]?.[col];
    expect(feature).toBeInstanceOf(FieldFeature);
    return feature as FieldFeature;
  };

  expect(fieldAt(before, 0, 8)).not.toBe(fieldAt(before, 0, 11));

  const joined = fieldAt(after, 0, 8);
  expect(fieldAt(after, 0, 11)).toBe(joined);
  expect(after.featureManager.features).toContain(joined);
  expect(joined.meeples.map((meeple) => meeple.player.color).sort()).toEqual([
    "red",
    "red",
  ]);
});

test("merged field highlights draw only once and separate again when replaying backward", () => {
  const document = { ...syntheticReplay(), position: 30 };
  const before = replayGame(document).game;
  const after = replayGame({ ...document, position: 31 }).game;
  const atCell = (row: number, col: number) =>
    featureHighlightAtPoint(before, {
      x: BOARD_ORIGIN + (col + 0.5) * (TILE_SIZE / 5),
      y: BOARD_ORIGIN + (row + 0.5) * (TILE_SIZE / 5),
    });
  const firstField = atCell(0, 8);
  const secondField = atCell(0, 11);
  if (!firstField || !secondField) throw new Error("Expected both fields");

  const annotations = [firstField, secondField].map((highlight, index) => ({
    id: `field-${index}`,
    type: "feature" as const,
    color: "#ffffff",
    ...highlight,
  }));

  expect(resolveVisibleAnnotations(before, annotations)).toHaveLength(2);
  expect(resolveVisibleAnnotations(after, annotations)).toHaveLength(1);
  expect(resolveVisibleAnnotations(before, annotations)).toHaveLength(2);
});
