import Feature from "./Feature";
import PlacedTile from "../Tile/PlacedTile";
import RoadFeature from "./RoadFeature";
import CityFeature from "./CityFeature";
import FieldFeature from "./FieldFeature";
import MonasteryFeature from "./MonasteryFeature";
import Board from "../Board";
import Meeple from "../Meeple";

const SIZE = 5;

/**
 * Manages the features of the board.
 *
 * It contains all the features and manages how
 * they are added to the board.
 */
class FeatureManager {
  private board: Board;

  lastAdded: { [key: number]: Feature } = {};
  features: Feature[];
  featureMap: {
    [key: number]: {
      [key: number]: Feature;
    };
  };

  /**
   * Initializes the feature manager.
   */
  constructor(board: Board) {
    this.board = board;
    this.features = [];
    this.featureMap = {};
  }

  /**
   * Add meeple to the feature of the placed tile.
   *
   * @param placedTile The tile that is being added to the board.
   * @param position The position of the meeple in the tile.
   * @param meeple The meeple to add.
   */
  addMeeple(placedTile: PlacedTile, position: number, meeple: Meeple) {
    const feature = this.lastAdded[position];
    placedTile.placeMeeple(meeple, position, feature.id);
    feature.meeples.push(meeple);
  }

  /**
   * Add all the features of the placed tile to the board.
   *
   * @param placedTile The tile that is being added to the board.
   */
  addFeatures(placedTile: PlacedTile) {
    this.lastAdded = {};

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (col === 0 && row === 0) continue;
        if (col === 0 && row === SIZE - 1) continue;
        if (col === SIZE - 1 && row === 0) continue;
        if (col === SIZE - 1 && row === SIZE - 1) continue;

        const absoluteRow = placedTile.row * SIZE + row;
        const absoulteCol = placedTile.col * SIZE + col;
        const cell = placedTile.cells[row][col];
        const fType = cell[0];
        const fNumber = parseInt(cell[1]);

        let new_feature;
        if (this.lastAdded[fNumber]) {
          new_feature = this.lastAdded[fNumber];
          new_feature.addCell(placedTile, row, col);
        } else {
          new_feature = this.buildFeature(placedTile, row, col, fType);
          if (!new_feature) continue;
          this.lastAdded[fNumber] = new_feature;
          this.features.push(new_feature);
        }

        this.featureMap[absoluteRow] ||= {};
        this.featureMap[absoluteRow][absoulteCol] = new_feature;

        let rowOffset = 0;
        let colOffset = 0;
        if (row === 0) rowOffset = -1;
        else if (row === SIZE - 1) rowOffset = 1;
        else if (col === 0) colOffset = -1;
        else if (col === SIZE - 1) colOffset = 1;
        else continue;

        const existing =
          this.featureMap[absoluteRow + rowOffset] &&
          this.featureMap[absoluteRow + rowOffset][absoulteCol + colOffset];

        if (existing && existing.id !== new_feature.id) {
          // merge() clears the absorbed feature's tiles. Keep its cell list so
          // only those map entries need updating, rather than scanning the board.
          const absorbedTiles = new_feature.tiles;
          existing.merge(new_feature);

          for (const tileRow in absorbedTiles) {
            for (const tileCol in absorbedTiles[tileRow]) {
              const { tile, cells } = absorbedTiles[tileRow][tileCol];
              for (const cell of cells) {
                const cellRow = tile.row * SIZE + Number(cell[0]);
                const cellCol = tile.col * SIZE + Number(cell[2]);
                this.featureMap[cellRow][cellCol] = existing;
              }
            }
          }

          this.features = this.features.filter((f) => f.id !== new_feature.id);
          for (const [number, feature] of Object.entries(this.lastAdded)) {
            if (feature.id === new_feature.id) {
              this.lastAdded[Number(number)] = existing;
            }
          }
        }
      }
    }
  }

  /**
   * Get all the available spots to place a meeple.
   *
   * @returns The available spots to place a meeple.
   */
  availableMeepleSpots() {
    const featuresWithoutMeeples: { [key: number]: string } = {};

    for (const key in this.lastAdded) {
      const feature = this.lastAdded[key];
      if (feature.meeples.length === 0) {
        featuresWithoutMeeples[key] = feature.meepleClass();
      }
    }
    return featuresWithoutMeeples;
  }

  /**
   * Returns a Feature object based on the type of the feature.
   *
   * @param tile First tile included in the feature.
   * @param row Row of the first cell within the tile.
   * @param col Col of the first cell within the tile.
   * @param fType Feature type.
   * @returns RoadFeature, CityFeature, FieldFeature, MonasteryFeature or null.
   */
  buildFeature(
    tile: PlacedTile,
    row: number,
    col: number,
    fType: string,
  ): Feature | null {
    switch (fType) {
      case "R":
        return new RoadFeature(this.board, tile, row, col);
      case "C":
        return new CityFeature(this.board, tile, row, col);
      case "F":
        return new FieldFeature(this.board, tile, row, col);
      case "M":
        return new MonasteryFeature(this.board, tile, row, col);
      default:
        return null;
    }
  }

  /**
   * Refresh projected scores after placing a tile, before the meeple decision.
   *
   * Feature merging can change ownership and deletes the absorbed feature's
   * cached score. Keep unrealized scores in sync with the live board without
   * performing actual scoring or returning meeples early.
   */
  updateUnrealizedScores() {
    const finishedCities: CityFeature[] = [];

    for (const feature of new Set(Object.values(this.lastAdded))) {
      if (feature instanceof FieldFeature) continue;
      if (feature instanceof MonasteryFeature) continue;

      this.updateUnrealizedScore(feature);
      if (feature instanceof CityFeature && feature.finished()) {
        finishedCities.push(feature);
      }
    }

    for (const monastery of this.features.filter(
      (feature) => feature instanceof MonasteryFeature,
    )) {
      this.updateUnrealizedScore(monastery);
    }

    const changedFields = new Set<FieldFeature>(
      Object.values(this.lastAdded).filter(
        (feature) => feature instanceof FieldFeature,
      ) as FieldFeature[],
    );
    for (const city of finishedCities) {
      this.addFinishedCityToFields(city, changedFields);
    }
    for (const field of changedFields) {
      this.updateUnrealizedScore(field);
    }
  }

  private updateUnrealizedScore(feature: Feature) {
    const players = new Set(feature.players());
    for (const player of players) {
      delete player.unfinishedFeatures[feature.id];
    }
    for (const player of feature.winners()) {
      player.unfinishedFeatures[feature.id] = feature.score();
    }
  }

  private addFinishedCityToFields(
    city: CityFeature,
    changedFields: Set<FieldFeature>,
  ) {
    for (const row of Object.keys(city.tiles).map(Number)) {
      for (const col of Object.keys(city.tiles[row]).map(Number)) {
        const { cells } = city.tiles[row][col];
        for (const cell of cells) {
          const absoluteRow = row * SIZE + parseInt(cell[0]);
          const absoulteCol = col * SIZE + parseInt(cell[2]);
          for (const [rowOffset, colOffset] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            if (!this.featureMap[absoluteRow + rowOffset]) continue;
            const feature =
              this.featureMap[absoluteRow + rowOffset][absoulteCol + colOffset];
            if (feature && feature instanceof FieldFeature) {
              feature.addFinishedCity(city);
              changedFields.add(feature);
            }
          }
        }
      }
    }
  }

  /**
   * Calculate the score for the recently added/changed features.
   * Also, return the meeples to the players.
   */
  score() {
    // First, calculate the score for roads and cities
    const finishedCities = [];
    for (const feature of Object.values(this.lastAdded)) {
      if (feature instanceof FieldFeature) continue;
      if (feature instanceof MonasteryFeature) continue;

      const score = feature.score();
      for (const player of feature.winners()) {
        if (feature.finished()) {
          player.finishedFeatures[feature.id] = score;
          delete player.unfinishedFeatures[feature.id];
        } else {
          player.unfinishedFeatures[feature.id] = score;
        }
      }
      for (const player of feature.losers()) {
        delete player.unfinishedFeatures[feature.id];
      }

      // Get meeples back
      if (feature.finished()) {
        feature.removeMeeples();
        if (feature instanceof CityFeature) {
          finishedCities.push(feature);
        }
      }
    }

    // Second, calculate score for all monasteries
    const monasteries = this.features.filter(
      (f) => f instanceof MonasteryFeature,
    );
    for (const monastery of monasteries) {
      const winners = monastery.winners();
      if (winners.length === 0) continue;
      const score = monastery.score();

      if (monastery.finished()) {
        monastery.removeMeeples();
        winners[0].finishedFeatures[monastery.id] = score;
        delete winners[0].unfinishedFeatures[monastery.id];
      } else {
        winners[0].unfinishedFeatures[monastery.id] = score;
      }
    }

    // Finally, fields.
    const changedFields = new Set<FieldFeature>(
      Object.values(this.lastAdded).filter(
        (f) => f instanceof FieldFeature,
      ) as FieldFeature[],
    );
    for (const city of finishedCities) {
      this.addFinishedCityToFields(city, changedFields);
    }

    for (const field of changedFields) {
      const score = field.score();
      for (const player of field.winners()) {
        player.unfinishedFeatures[field.id] = score;
      }
      for (const player of field.losers()) {
        delete player.unfinishedFeatures[field.id];
      }
    }
  }

  toString() {
    let str = "";
    const colors = [
      "🟩",
      "🟥",
      "🟦",
      "🟧",
      "🟨",
      "⬜",
      "🟪",
      "🟫",
      "🔴",
      "🟠",
      "🟡",
      "🟢",
      "🔵",
      "🟣",
      "🟤",
    ];
    const featureColor: { [key: number]: string } = {};

    for (let row = -10; row <= 20; row++) {
      for (let col = -10; col <= 20; col++) {
        if (this.featureMap[row] && this.featureMap[row][col]) {
          const feature = this.featureMap[row][col];
          if (!featureColor[feature.id]) {
            featureColor[feature.id] = colors.pop() || "x";
            colors.unshift(featureColor[feature.id]);
          }

          const color = featureColor[feature.id];
          str += color;
        } else {
          str += "⬛";
        }
      }
      str += "\n";
    }
    return str;
  }
}

export default FeatureManager;
