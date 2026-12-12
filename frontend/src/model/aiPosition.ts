import type Game from "./Game";
import type Tile from "./Tile/Tile";
import RotatedTile from "./Tile/RotatedTile";

// Indexed by Lab type - 1. Clockwise turns from the engine's canonical
// orientation to Lab's printed orientation, before the user's rotation.
const types = [
  5, 6, 9, 10, 7, 8, 12, 13, 16, 11, 14, 17, 18, 15, 19, 22, 0, 23, 20, 1, 2,
  21, 3, 4,
];
const offsets = [
  3, 3, 3, 3, 3, 3, 1, 1, 3, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 3, 3,
];

// Engine slots are the first edge or half-edge belonging to a feature,
// clockwise from north, followed by the monastery. Sample Lab's rotated
// grid so symmetric rotations still distinguish the two sides of a road.
const samples = [2, 14, 22, 10, 1, 3, 9, 19, 23, 21, 15, 5, 12];
function slots(cells: RotatedTile["cells"]) {
  const grid = cells.flat();
  return [
    0,
    ...samples.map((index, i) => {
      const cell = grid[index];
      const valid =
        i < 4
          ? cell[0] === "C" || cell[0] === "R"
          : cell[0] === (i === 12 ? "M" : "F");
      return valid ? Number(cell[1]) : -1;
    }),
  ];
}

export function aiPosition(game: Game, tile: Tile) {
  const history = [];
  let discard = 0;
  for (let i = 0; i < game.board.movements.length; i++) {
    const { placedTile, col, row } = game.board.movements[i];
    if (i > 0) {
      const { rotation, tile: played } = placedTile.rotatedTile;
      history.push({
        type: types[played.type - 1],
        move: [
          col,
          -row,
          (rotation + offsets[played.type - 1]) % 4,
          slots(placedTile.cells).indexOf(placedTile.meeple?.position ?? 0),
        ],
      });
    }
    while (game.discardPositions[discard] === i) {
      history.push({ type: types[game.discardedTiles[discard++].type - 1] });
    }
  }
  return { history, type: types[tile.type - 1] };
}

export function labMove(tile: Tile, [col, y, rot, slot]: number[]) {
  const rotation = (rot + 4 - offsets[tile.type - 1]) % 4;
  const cells = new RotatedTile({ tile, rotation }).cells;
  const position = slots(cells)[slot];
  const kind = cells.flat().find((cell) => Number(cell[1]) === position)?.[0];
  return { col, row: -y, rotation, position, kind };
}
