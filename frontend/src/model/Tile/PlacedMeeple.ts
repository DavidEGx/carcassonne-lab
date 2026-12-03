import Meeple from "../Meeple";

/**
 * Represents a meeple placed on a tile.
 * This is used to keep track of the meeple's position and feature.
 *
 * Notice when the meeple is scored, we don't remove it from the tile.
 * We marked it as scored so we don't display it.
 *
 * @param meeple The meeple placed on the tile.
 * @param position The position of the meeple in the tile.
 * @param featureId The feature id of the meeple.
 * @param scored If the meeple has been scored.
 */
class PlacedMeeple {
  meeple: Meeple;
  position: number;
  featureId: number;
  scored: boolean;

  /**
   * Creates a placed meeple.
   *
   * @param meeple The meeple that is being placed on the tile.
   * @param position Position of the meeple within the tile.
   * @param featureId Feature this meeple is part of.
   */
  constructor(meeple: Meeple, position: number, featureId: number) {
    this.meeple = meeple;
    this.position = position;
    this.featureId = featureId;
    this.scored = false;
  }
}

export default PlacedMeeple;
