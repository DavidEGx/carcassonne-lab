import Feature from "./Feature";

/**
 * Represents a city within the board.
 */
class CityFeature extends Feature {
  meepleClass(): string {
    return "knight";
  }

  /**
   * Get the score for this city:
   *  - One point per tile.
   *  - One extra point per shield.
   *  - Double the score if the city is finished.
   *
   * @returns Score this city is worth.
   */
  score(): number {
    let score = 0;
    for (const row of Object.keys(this.tiles).map(Number)) {
      for (const { tile } of Object.values(this.tiles[row])) {
        score += 1;
        if (tile.rotatedTile.tile.shield) {
          score += 1;
        }
      }
    }
    if (this.finished()) {
      score *= 2;
    }
    return score;
  }
}

export default CityFeature;
