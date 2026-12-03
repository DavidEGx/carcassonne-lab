import { MOVE_RATINGS, type MoveRating } from "../components/moveRatings";
import { BASE64_ALPHABET } from "./constants";

type Ratings = Partial<Record<number, MoveRating>>;
const ENCODING = BASE64_ALPHABET[0];
const SKIP_OFFSET = 20;
const MAX_SKIP = BASE64_ALPHABET.length - 1 - SKIP_OFFSET;

/** A identifies sparse encoding; 0–3 rate a move, 21–63 skip 1–43 moves. */
export function encodeMoveRatings(ratings: Ratings, moveCount: number): string {
  let encoded = ENCODING;
  let cursor = 0;
  const indices = Object.keys(ratings)
    .map(Number)
    .sort((a, b) => a - b);
  for (const index of indices) {
    if (!Number.isInteger(index) || index < 0 || index >= moveCount) continue;
    const rating = MOVE_RATINGS.indexOf(ratings[index]!);
    if (rating < 0) continue;
    let gap = index - cursor;
    while (gap > 0) {
      const skip = Math.min(gap, MAX_SKIP);
      encoded += BASE64_ALPHABET[SKIP_OFFSET + skip];
      gap -= skip;
    }
    encoded += BASE64_ALPHABET[rating];
    cursor = index + 1;
  }
  return encoded.length === 1 ? "" : encoded;
}

/** Invalid or unsupported ratings never prevent loading the game. */
export function decodeMoveRatings(encoded: string, moveCount: number): Ratings {
  if (encoded[0] !== ENCODING) return {};
  const ratings: Ratings = {};
  let cursor = 0;
  for (const character of encoded.slice(1)) {
    const value = BASE64_ALPHABET.indexOf(character);
    if (value >= 0 && value < MOVE_RATINGS.length) {
      if (cursor >= moveCount) return {};
      ratings[cursor++] = MOVE_RATINGS[value];
    } else if (value > SKIP_OFFSET) {
      cursor += value - SKIP_OFFSET;
      if (cursor > moveCount) return {};
    } else {
      return {};
    }
  }
  return ratings;
}
