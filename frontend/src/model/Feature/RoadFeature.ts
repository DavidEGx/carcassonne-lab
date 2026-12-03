import Feature from "./Feature";

/**
 * Represents a road within the board.
 */
class RoadFeature extends Feature {
  meepleClass(): string {
    return "thief";
  }

  /**
   * Cound points for this road, just one point per tile.
   *
   * @returns Total score of this road.
   */
  score(): number {
    let score = 0;
    for (const row of Object.keys(this.tiles).map(Number)) {
      score += Object.keys(this.tiles[row]).length;
    }
    return score;
  }
}

export default RoadFeature;
