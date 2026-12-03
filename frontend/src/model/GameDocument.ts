import Tile from "./Tile/Tile";

export type EncodedMovement = {
  col: number;
  row: number;
  rotation: number;
  meeplePosition: number;
};

export type PlayerDocument = {
  name: string;
  color: string;
};

export type GameDocument = {
  version: number;
  position: number;
  discardPositions: number[];
  stack: Tile[];
  movements: EncodedMovement[];
  players: PlayerDocument[];
};
