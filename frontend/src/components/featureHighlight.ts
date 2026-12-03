import type Game from "../model/Game";
import {
  AUTO_DRAWING_COLOR,
  featureCellsIncludingCorners,
  type BoardPoint,
  type DrawingAnnotation,
  type FeatureAnnotation,
} from "./drawingAnnotations";
import { BOARD_ORIGIN, TILE_SIZE } from "./board/boardLayout";

const FEATURE_GRID_SIZE = 5;
const FEATURE_CELL_SIZE = TILE_SIZE / FEATURE_GRID_SIZE;

export type FeatureHighlightData = Pick<
  FeatureAnnotation,
  "anchor" | "cells" | "featureKind" | "majorityColors" | "score"
>;

const PLAYER_HIGHLIGHT_COLORS: Record<string, string> = {
  black: "var(--black-player-color)",
  blue: "var(--blue-player-color)",
  green: "var(--green-player-color)",
  red: "var(--red-player-color)",
  yellow: "var(--yellow-player-color)",
};

function playerHighlightColor(color: string) {
  return PLAYER_HIGHLIGHT_COLORS[color.toLowerCase()] ?? color;
}

export function featureHighlightStyle(annotation: FeatureAnnotation) {
  const isAuto = annotation.color.toLowerCase() === AUTO_DRAWING_COLOR;
  const majorityColors = isAuto
    ? [...new Set(annotation.majorityColors ?? [])].map(playerHighlightColor)
    : [];
  const color = majorityColors[0] ?? annotation.color;

  return {
    color,
    stripeColors: majorityColors.length > 1 ? majorityColors : [],
  };
}

/** Find the connected feature under a board point in the current game. */
export function featureHighlightAtPoint(
  game: Game,
  point: BoardPoint,
): FeatureHighlightData | null {
  const tileCol = Math.floor((point.x - BOARD_ORIGIN) / TILE_SIZE);
  const tileRow = Math.floor((point.y - BOARD_ORIGIN) / TILE_SIZE);
  const localX = point.x - (BOARD_ORIGIN + tileCol * TILE_SIZE);
  const localY = point.y - (BOARD_ORIGIN + tileRow * TILE_SIZE);
  const cellCol = Math.floor(localX / FEATURE_CELL_SIZE);
  const cellRow = Math.floor(localY / FEATURE_CELL_SIZE);
  const absoluteRow = tileRow * FEATURE_GRID_SIZE + cellRow;
  const absoluteCol = tileCol * FEATURE_GRID_SIZE + cellCol;
  let feature = game.featureManager.featureMap[absoluteRow]?.[absoluteCol];

  // Corners are intentionally absent from featureMap because diagonally
  // touching tiles do not connect. Resolve them by their tile-local feature
  // label for highlighting only.
  const isCorner =
    (cellRow === 0 || cellRow === FEATURE_GRID_SIZE - 1) &&
    (cellCol === 0 || cellCol === FEATURE_GRID_SIZE - 1);
  if (!feature && isCorner) {
    const cornerFeature = game.featureManager.features.find((candidate) => {
      const tileFeature = candidate.tiles[tileRow]?.[tileCol];
      if (!tileFeature) return false;
      return featureCellsIncludingCorners(
        tileFeature.tile.cells,
        tileFeature.cells,
      ).has(`${cellRow},${cellCol}`);
    });
    if (cornerFeature) feature = cornerFeature;
  }
  if (!feature) return null;

  const cells: BoardPoint[] = [];
  for (const [row, columns] of Object.entries(feature.tiles)) {
    for (const [col, tileFeature] of Object.entries(columns)) {
      const featureCells = featureCellsIncludingCorners(
        tileFeature.tile.cells,
        tileFeature.cells,
      );
      for (const cell of featureCells) {
        const [localRow, localCol] = cell.split(",").map(Number);
        cells.push({
          x:
            BOARD_ORIGIN +
            Number(col) * TILE_SIZE +
            localCol * FEATURE_CELL_SIZE,
          y:
            BOARD_ORIGIN +
            Number(row) * TILE_SIZE +
            localRow * FEATURE_CELL_SIZE,
        });
      }
    }
  }

  const meepleClass = feature.meepleClass();

  return {
    // Anchor the annotation to the center of the clicked feature cell so it
    // can find the equivalent feature after a game replay is reconstructed.
    anchor: {
      x:
        BOARD_ORIGIN +
        tileCol * TILE_SIZE +
        (cellCol + 0.5) * FEATURE_CELL_SIZE,
      y:
        BOARD_ORIGIN +
        tileRow * TILE_SIZE +
        (cellRow + 0.5) * FEATURE_CELL_SIZE,
    },
    cells,
    featureKind:
      meepleClass === "farmer"
        ? "field"
        : meepleClass === "thief"
          ? "road"
          : "standard",
    majorityColors: feature.winners().map((player) => player.color),
    score: feature.score(),
  };
}

/** Recalculate a stored highlight against the currently replayed board. */
export function resolveFeatureHighlight(
  game: Game,
  annotation: FeatureAnnotation,
): FeatureAnnotation | null {
  const current = featureHighlightAtPoint(game, annotation.anchor);
  if (!current) return null;

  return {
    ...annotation,
    cells: current.cells,
    featureKind: current.featureKind,
    majorityColors: current.majorityColors,
    score: current.score,
  };
}

/** Draw a merged feature once while retaining its original saved highlights. */
export function resolveVisibleAnnotations(
  game: Game,
  annotations: DrawingAnnotation[],
): DrawingAnnotation[] {
  const visible: DrawingAnnotation[] = [];
  const highlightedCells = new Set<string>();

  for (const annotation of annotations) {
    if (annotation.type !== "feature") {
      visible.push(annotation);
      continue;
    }

    const current = resolveFeatureHighlight(game, annotation);
    const firstCell = current?.cells[0];
    if (!current || !firstCell) continue;

    // A cell can belong to only one current feature, so its first cell is a
    // stable key for highlights whose anchors now resolve to the same field.
    const key = `${firstCell.x},${firstCell.y}`;
    if (highlightedCells.has(key)) continue;
    highlightedCells.add(key);
    visible.push(current);
  }

  return visible;
}
