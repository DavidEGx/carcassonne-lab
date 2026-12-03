import type { DrawingAnnotation } from "../components/drawingAnnotations";
import { isMoveRating, type MoveRating } from "../components/moveRatings";
import { formatGamePath } from "../model/GameCodec";
import { parsePlayerColor } from "../model/playerColors";
import type { GameDocument } from "../model/GameDocument";

const STORAGE_PREFIX = "carcassonne-sandbox:drawings:v1:";
const STORAGE_VERSION = 1;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type PersistedDrawingState = {
  annotations: DrawingAnnotation[];
  moveRatings: Partial<Record<number, MoveRating>>;
};

type StoredDrawingState = PersistedDrawingState & {
  version: typeof STORAGE_VERSION;
};

function emptyDrawingState(): PersistedDrawingState {
  return { annotations: [], moveRatings: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPoint(value: unknown) {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}

function isAnnotation(value: unknown): value is DrawingAnnotation {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.color !== "string" ||
    typeof value.type !== "string"
  ) {
    return false;
  }

  switch (value.type) {
    case "pen":
      return Array.isArray(value.points) && value.points.every(isPoint);
    case "arrow":
      return (
        isPoint(value.from) &&
        isPoint(value.to) &&
        (value.bend === undefined || isPoint(value.bend))
      );
    case "edge":
    case "spotlight":
      return isPoint(value.from) && isPoint(value.to);
    case "correction":
      return (
        isPoint(value.from) &&
        isPoint(value.to) &&
        (value.bend === undefined || isPoint(value.bend)) &&
        (value.subject === "tile" || value.subject === "meeple")
      );
    case "feature":
      return (
        isPoint(value.anchor) &&
        Array.isArray(value.cells) &&
        value.cells.every(isPoint) &&
        (value.featureKind === "field" ||
          value.featureKind === "road" ||
          value.featureKind === "standard") &&
        isFiniteNumber(value.score)
      );
    case "marker":
      return isPoint(value.point) && isFiniteNumber(value.number);
    case "note":
      return isPoint(value.point) && typeof value.text === "string";
    default:
      return false;
  }
}

function parseMoveRatings(
  value: unknown,
): Partial<Record<number, MoveRating>> | null {
  if (!isRecord(value)) return null;

  const ratings: Partial<Record<number, MoveRating>> = {};
  for (const [moveIndex, rating] of Object.entries(value)) {
    if (!/^\d+$/.test(moveIndex) || typeof rating !== "string") return null;
    if (!isMoveRating(rating)) return null;
    ratings[Number(moveIndex)] = rating;
  }
  return ratings;
}

function browserStorage(): StorageLike | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

/**
 * A review is independent of the current replay cursor. Forking changes its
 * movements (and sometimes stack), producing a new key while the mounted tab
 * carries the drawings into that new review.
 */
export function drawingStorageKey(document: GameDocument) {
  const reviewPath = formatGamePath({ ...document, position: 0 });
  const players = document.players.map(({ name, color }) => [
    name,
    parsePlayerColor(color).color,
  ]);
  return `${STORAGE_PREFIX}${reviewPath}:${JSON.stringify(players)}`;
}

export function loadDrawingState(
  key: string,
  storage: StorageLike | null = browserStorage(),
): PersistedDrawingState {
  if (!storage) return emptyDrawingState();

  try {
    const serialized = storage.getItem(key);
    if (!serialized) return emptyDrawingState();

    const parsed: unknown = JSON.parse(serialized);
    if (
      !isRecord(parsed) ||
      parsed.version !== STORAGE_VERSION ||
      !Array.isArray(parsed.annotations) ||
      !parsed.annotations.every(isAnnotation)
    ) {
      return emptyDrawingState();
    }

    const moveRatings = parseMoveRatings(parsed.moveRatings);
    if (!moveRatings) return emptyDrawingState();

    return { annotations: parsed.annotations, moveRatings };
  } catch {
    return emptyDrawingState();
  }
}

export function saveDrawingState(
  key: string,
  state: PersistedDrawingState,
  storage: StorageLike | null = browserStorage(),
) {
  if (!storage) return false;

  try {
    if (
      state.annotations.length === 0 &&
      Object.keys(state.moveRatings).length === 0
    ) {
      storage.removeItem(key);
      return true;
    }

    const stored: StoredDrawingState = {
      version: STORAGE_VERSION,
      annotations: state.annotations,
      moveRatings: state.moveRatings,
    };
    storage.setItem(key, JSON.stringify(stored));
    return true;
  } catch {
    return false;
  }
}
