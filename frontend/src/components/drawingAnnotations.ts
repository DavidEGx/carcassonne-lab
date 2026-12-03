export type BoardPoint = { x: number; y: number };

export type DrawingTool =
  | "select"
  | "correction"
  | "arrow"
  | "pen"
  | "feature"
  | "marker"
  | "note"
  | "edge"
  | "spotlight"
  | "eraser";

type AnnotationBase = {
  id: string;
  color: string;
};

export type PenAnnotation = AnnotationBase & {
  type: "pen";
  points: BoardPoint[];
};

export type ArrowAnnotation = AnnotationBase & {
  type: "arrow";
  from: BoardPoint;
  to: BoardPoint;
  /** Optional point on the curve halfway between its endpoints. */
  bend?: BoardPoint;
};

export type CorrectionAnnotation = AnnotationBase & {
  type: "correction";
  from: BoardPoint;
  to: BoardPoint;
  /** Optional point on the arrow curve halfway between its endpoints. */
  bend?: BoardPoint;
  subject: "tile" | "meeple";
};

export type FeatureAnnotation = AnnotationBase & {
  type: "feature";
  /** A cell on the board used to find this feature in the current game. */
  anchor: BoardPoint;
  cells: BoardPoint[];
  featureKind: "field" | "road" | "standard";
  /** Player colors tied for the most meeples on the current feature. */
  majorityColors?: string[];
  score: number;
};

export type MarkerAnnotation = AnnotationBase & {
  type: "marker";
  point: BoardPoint;
  number: number;
};

export type NoteAnnotation = AnnotationBase & {
  type: "note";
  point: BoardPoint;
  text: string;
};

export type EdgeAnnotation = AnnotationBase & {
  type: "edge";
  from: BoardPoint;
  to: BoardPoint;
};

export type SpotlightAnnotation = AnnotationBase & {
  type: "spotlight";
  from: BoardPoint;
  to: BoardPoint;
};

export type DrawingAnnotation =
  | PenAnnotation
  | ArrowAnnotation
  | CorrectionAnnotation
  | FeatureAnnotation
  | MarkerAnnotation
  | NoteAnnotation
  | EdgeAnnotation
  | SpotlightAnnotation;

export const DRAWING_COLORS = [
  "#ffffff",
  "#d5423d",
  "#ffd400",
  "#ff8a00",
  "#259554",
  "#3478c7",
  "#a855f7",
];

export const AUTO_DRAWING_COLOR = DRAWING_COLORS[0];

const DRAWING_COLOR_NAMES: Record<string, string> = {
  "#ffffff": "white",
  "#d5423d": "red",
  "#ffd400": "yellow",
  "#ff8a00": "orange",
  "#259554": "green",
  "#3478c7": "blue",
  "#a855f7": "purple",
};

export function drawingColorName(color: string, whiteIsAuto = false) {
  if (whiteIsAuto && color.toLowerCase() === AUTO_DRAWING_COLOR) return "auto";
  return DRAWING_COLOR_NAMES[color.toLowerCase()] ?? color;
}

export function nextDrawingColor(currentColor: string) {
  const currentIndex = DRAWING_COLORS.indexOf(currentColor);
  return DRAWING_COLORS[(currentIndex + 1) % DRAWING_COLORS.length];
}

export function createDrawingId() {
  const randomPart = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `drawing-${randomPart}`;
}

function translatePoint(point: BoardPoint, dx: number, dy: number) {
  return { x: point.x + dx, y: point.y + dy };
}

export function translateAnnotation(
  annotation: DrawingAnnotation,
  dx: number,
  dy: number,
): DrawingAnnotation {
  switch (annotation.type) {
    case "pen":
      return {
        ...annotation,
        points: annotation.points.map((point) => translatePoint(point, dx, dy)),
      };
    case "arrow":
      return {
        ...annotation,
        from: translatePoint(annotation.from, dx, dy),
        to: translatePoint(annotation.to, dx, dy),
        ...(annotation.bend
          ? { bend: translatePoint(annotation.bend, dx, dy) }
          : {}),
      };
    case "correction":
      return {
        ...annotation,
        from: translatePoint(annotation.from, dx, dy),
        to: translatePoint(annotation.to, dx, dy),
        ...(annotation.bend
          ? { bend: translatePoint(annotation.bend, dx, dy) }
          : {}),
      };
    case "edge":
    case "spotlight":
      return {
        ...annotation,
        from: translatePoint(annotation.from, dx, dy),
        to: translatePoint(annotation.to, dx, dy),
      };
    case "feature":
      return {
        ...annotation,
        anchor: translatePoint(annotation.anchor, dx, dy),
        cells: annotation.cells.map((point) => translatePoint(point, dx, dy)),
      };
    case "marker":
    case "note":
      return {
        ...annotation,
        point: translatePoint(annotation.point, dx, dy),
      };
  }
}

export function pointsToPath(points: BoardPoint[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const midpoint = {
      x: (previous.x + point.x) / 2,
      y: (previous.y + point.y) / 2,
    };
    return `${path} Q ${previous.x} ${previous.y} ${midpoint.x} ${midpoint.y}`;
  }, "");
}

export function annotationDistance(from: BoardPoint, to: BoardPoint) {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

function automaticArrowControl(from: BoardPoint, to: BoardPoint) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const curve = Math.min(36, annotationDistance(from, to) * 0.18);
  const length = Math.max(1, Math.hypot(dx, dy));
  return {
    x: (from.x + to.x) / 2 - (dy / length) * curve,
    y: (from.y + to.y) / 2 + (dx / length) * curve,
  };
}

type ArrowCurve = Pick<ArrowAnnotation, "from" | "to" | "bend">;

export function arrowBendPoint(annotation: ArrowCurve) {
  if (annotation.bend) return annotation.bend;

  const control = automaticArrowControl(annotation.from, annotation.to);
  return {
    x: annotation.from.x * 0.25 + control.x * 0.5 + annotation.to.x * 0.25,
    y: annotation.from.y * 0.25 + control.y * 0.5 + annotation.to.y * 0.25,
  };
}

export function arrowBezierControl(annotation: ArrowCurve) {
  const bend = arrowBendPoint(annotation);
  return {
    x: bend.x * 2 - (annotation.from.x + annotation.to.x) / 2,
    y: bend.y * 2 - (annotation.from.y + annotation.to.y) / 2,
  };
}

const TILE_CORNERS = [
  [0, 0],
  [0, 4],
  [4, 0],
  [4, 4],
] as const;

/**
 * Add the visually meaningful tile corners that the feature model omits from
 * connectivity calculations. A corner belongs to the feature with the same
 * tile-local label (for example, F2) as one of its modelled cells.
 */
export function featureCellsIncludingCorners(
  tileCells: readonly (readonly string[])[],
  featureCells: Iterable<string>,
) {
  const cells = new Set(featureCells);
  const labels = new Set(
    [...cells].map((cell) => {
      const [row, col] = cell.split(",").map(Number);
      return tileCells[row]?.[col];
    }),
  );

  for (const [row, col] of TILE_CORNERS) {
    if (labels.has(tileCells[row]?.[col])) cells.add(`${row},${col}`);
  }

  return cells;
}

export function featureLabelPoint(cells: BoardPoint[], cellSize: number) {
  if (cells.length === 0) return null;

  const centerOffset = cellSize / 2;
  const total = cells.reduce(
    (sum, cell) => ({ x: sum.x + cell.x, y: sum.y + cell.y }),
    { x: 0, y: 0 },
  );

  return {
    x: total.x / cells.length + centerOffset,
    y: total.y / cells.length + centerOffset,
  };
}

export function sameFeatureCells(
  first: readonly BoardPoint[],
  second: readonly BoardPoint[],
) {
  if (first.length !== second.length) return false;

  const firstCells = new Set(first.map(({ x, y }) => `${x},${y}`));
  return second.every(({ x, y }) => firstCells.has(`${x},${y}`));
}
