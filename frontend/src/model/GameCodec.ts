import {
  ALPHABET,
  BASE64_ALPHABET,
  MOVEMENT_CHARS,
  TILE_TYPE_BASE,
} from "./constants";
import { EncodedMovement, GameDocument } from "./GameDocument";
import GameLoadError from "./GameLoadError";
import Tile from "./Tile/Tile";
import TileFactory from "./Tile/TileFactory";
import { resolvePlayerColors } from "./playerColors";

export const CURRENT_GAME_VERSION = 0;

export function encodeTileTypes(tileTypes: number[]) {
  let numberB10 = BigInt(0);
  for (const tileType of tileTypes) {
    numberB10 = numberB10 * BigInt(TILE_TYPE_BASE) + BigInt(tileType - 1);
  }

  let numberB8 = numberB10.toString(8);
  if (numberB8.length % 2) {
    numberB8 = "0" + numberB8;
  }

  let numberB64 = "";
  for (let i = 0; i < numberB8.length; i += 2) {
    const idx = parseInt(numberB8.substring(i, i + 2), 8);
    numberB64 += BASE64_ALPHABET[idx];
  }

  return numberB64;
}

export function encodeStack(tiles: Tile[]) {
  return encodeTileTypes(tiles.map((tile) => tile.type));
}

export function decodeStack(serialized: string) {
  if (!serialized) {
    throw new GameLoadError("invalid-stack", "Missing stack");
  }

  const tiles = [...TileFactory.getAll()];

  let numberB8 = "";
  for (let i = 0; i < serialized.length; i++) {
    const c = serialized.charAt(i);
    const idx = BASE64_ALPHABET.indexOf(c);
    if (idx === -1) {
      throw new GameLoadError("invalid-stack", `Invalid stack character: ${c}`);
    }
    const s = idx.toString(8).padStart(2, "0");
    numberB8 += s;
  }

  const numberB10 = BigInt("0o" + numberB8);
  let n = numberB10;
  const tileTypes: number[] = [];
  while (n > 0) {
    const tileTypeMinus1 = n % BigInt(TILE_TYPE_BASE);
    const tileType = Number(tileTypeMinus1) + 1;
    tileTypes.unshift(tileType);
    n = n / BigInt(TILE_TYPE_BASE);
  }

  return tileTypes.map((tileType) => {
    const idx = tiles.findIndex((tile) => tile.type === tileType);
    if (idx === -1) {
      throw new GameLoadError(
        "invalid-stack",
        `No tile of type ${tileType} available`,
      );
    }
    return tiles.splice(idx, 1)[0];
  });
}

export function encodeMovement(movement: EncodedMovement) {
  const row = ALPHABET[Math.abs(movement.row)];
  const col = ALPHABET[Math.abs(movement.col)];
  let rotation = movement.rotation;

  if (movement.col < 0) {
    rotation += 16;
  }
  if (movement.row < 0) {
    rotation += 32;
  }

  const rotationCoded = ALPHABET[rotation];
  return `${col}${row}${rotationCoded}${movement.meeplePosition}`;
}

export function decodeMovement(gameStr: string, idx: number): EncodedMovement {
  let col = ALPHABET.indexOf(gameStr[idx]);
  let row = ALPHABET.indexOf(gameStr[idx + 1]);
  let rotation = ALPHABET.indexOf(gameStr[idx + 2]);
  const meeplePosition = parseInt(gameStr[idx + 3]);

  if (col === -1 || row === -1 || rotation === -1) {
    throw new GameLoadError(
      "invalid-movement",
      `Invalid movement at index ${idx}`,
    );
  }

  if (Number.isNaN(meeplePosition)) {
    throw new GameLoadError(
      "invalid-movement",
      `Invalid meeple position at index ${idx}`,
    );
  }

  if (rotation >= 32) {
    rotation -= 32;
    row *= -1;
  }
  if (rotation >= 16) {
    rotation -= 16;
    col *= -1;
  }

  return {
    col,
    row,
    rotation,
    meeplePosition,
  };
}

export function encodeMovements(movements: EncodedMovement[]) {
  return movements.map(encodeMovement).join("");
}

export function decodeMovements(gameStr: string) {
  const movements: EncodedMovement[] = [];
  if (gameStr.length % MOVEMENT_CHARS !== 0) {
    throw new GameLoadError("invalid-movement", "Invalid game string length");
  }

  for (let idx = 0; idx < gameStr.length; idx += MOVEMENT_CHARS) {
    movements.push(decodeMovement(gameStr, idx));
  }

  return movements;
}

export function formatGamePath(document: GameDocument) {
  const position = [document.position, ...document.discardPositions].join(".");
  return `${document.version}/${position}/${encodeStack(
    document.stack,
  )}/${encodeMovements(document.movements)}`;
}

export function parseGamePosition(position: string) {
  const positionParts = position.split(".");
  const parsedPosition = Number(positionParts[0]);
  const discardPositions = positionParts.slice(1).map(Number);

  if (
    positionParts.some((part) => !/^\d+$/.test(part)) ||
    !Number.isInteger(parsedPosition) ||
    parsedPosition < 0 ||
    discardPositions.some(
      (discardPosition, idx) =>
        !Number.isInteger(discardPosition) ||
        discardPosition < 0 ||
        (idx > 0 && discardPosition < discardPositions[idx - 1]),
    )
  ) {
    throw new GameLoadError("invalid-position", "Invalid game position");
  }

  return { position: parsedPosition, discardPositions };
}

export function parseGamePath(
  gameString: string,
  playerNames: string[],
  playerColors: string[],
): GameDocument {
  const [version, position, stackStr, gameStr = ""] = gameString.split("/");
  const parsedVersion = parseInt(version);
  if (Number.isNaN(parsedVersion)) {
    throw new GameLoadError("unsupported-version", "Invalid game version");
  }
  const { position: parsedPosition, discardPositions } =
    parseGamePosition(position);

  const movements = decodeMovements(gameStr);
  if (
    discardPositions.some(
      (discardPosition) => discardPosition > movements.length,
    )
  ) {
    throw new GameLoadError("invalid-position", "Invalid discard position");
  }

  const colors = resolvePlayerColors(playerNames.length, playerColors);
  return {
    version: parsedVersion,
    position: parsedPosition,
    discardPositions,
    stack: decodeStack(stackStr),
    movements,
    players: playerNames.map((name, idx) => ({
      name,
      color: colors[idx],
    })),
  };
}
