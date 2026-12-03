import Meeple from "./Meeple";
import {
  formatPlayerColor,
  parsePlayerColor,
  type PlayerOutfit,
} from "./playerColors";

/**
 * Represents a player in the game.
 */
class Player {
  color: string;
  outfit?: PlayerOutfit;
  finishedFeatures: { [key: number]: number } = {};
  meeples: Meeple[];
  name: string;
  unfinishedFeatures: { [key: number]: number } = {};

  /**
   * Creates a player.
   *
   * @param name Name of the player.
   * @param colorCode Base color with an optional outfit suffix.
   */
  constructor(name: string, colorCode: string) {
    const { color, outfit } = parsePlayerColor(colorCode);
    this.color = color;
    this.outfit = outfit;
    this.name = name;
    this.meeples = [
      new Meeple(1, this),
      new Meeple(2, this),
      new Meeple(3, this),
      new Meeple(4, this),
      new Meeple(5, this),
      new Meeple(6, this),
      new Meeple(7, this),
    ];
  }

  get colorCode() {
    return formatPlayerColor(this.color, this.outfit);
  }

  /**
   * @returns The score of the player as it should be displayed on the board.
   */
  get score() {
    return Object.values(this.finishedFeatures).reduce((a, b) => a + b, 0);
  }

  /**
   * @returns The score of the player that is not yet counted on the board.
   */
  get unrealizedScore() {
    return Object.values(this.unfinishedFeatures).reduce((a, b) => a + b, 0);
  }

  /**
   * @returns The total score of the player,
   * including unfinished features.
   */
  get totalScore() {
    return this.score + this.unrealizedScore;
  }

  /**
   * Adds the points from all incomplete features to the scored total.
   *
   * This is used once the game has ended. Meeples remain on the board so the
   * final position can still be reviewed; only their points are settled.
   */
  scoreUnfinishedFeatures() {
    this.finishedFeatures = {
      ...this.finishedFeatures,
      ...this.unfinishedFeatures,
    };
    this.unfinishedFeatures = {};
  }
}

export default Player;
