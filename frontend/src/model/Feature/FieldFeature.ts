import CityFeature from "./CityFeature";
import Feature from "./Feature";

/**
 * Represents a field feature.
 *
 * Fields are features that are not finished until the end of the game.
 * They are scored based on the number of finished cities that they are connected to.
 *
 * @remarks
 * FeatureManager keeps track and add finished cities using the addFinishedCity method.
 *
 */
class FieldFeature extends Feature {
  private _finishedCities = new Set<CityFeature>();

  /**
   * Add a finished city to the field.
   *
   * @param city The city that is finished.
   */
  addFinishedCity(city: CityFeature) {
    this._finishedCities.add(city);
  }

  /**
   * @returns Class of feature in str format
   */
  meepleClass(): string {
    return "farmer";
  }

  /**
   * Override parent to merge finished cities attached to this field.
   *
   * @param that Feature to be merged.
   */
  merge(that: FieldFeature): void {
    super.merge(that);
    this._finishedCities = new Set([
      ...this._finishedCities,
      ...that._finishedCities,
    ]);
  }

  /**
   * Fields are never finished. Just return false.
   *
   * Even if the field is completely enclosed, it is
   * not finished and scored until the end of the game.
   *
   * @returns False.
   */
  finished(): boolean {
    return false;
  }

  /**
   * Score of the field. Number of finished cities * 3.
   *
   * @returns The score for the field.
   */
  score(): number {
    return this._finishedCities.size * 3;
  }
}

export default FieldFeature;
