enum ROTATION {
  NONE,
  RIGHT,
  UPSIDE,
  LEFT,
}

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz".split("");

enum GAME_STATE {
  EXPECTING_TILE,
  EXPECTING_MEEPLE,
  SCORING,
  GAME_OVER,
}

// Number of parts in a movement
// (Place tile, place meeple, score)
const MOVEMENT_PARTS = 3;

// Number of encoded URL characters per tile movement
// (col, row, rotation/signs, meeple)
const MOVEMENT_CHARS = 4;

const TILE_TYPE_BASE = 24;
const STARTING_TILE_ID = 36;

export {
  ALPHABET,
  BASE64_ALPHABET,
  GAME_STATE,
  MOVEMENT_CHARS,
  MOVEMENT_PARTS,
  ROTATION,
  STARTING_TILE_ID,
  TILE_TYPE_BASE,
};
