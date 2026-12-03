import Tile from "./Tile";

const tiles: Tile[] = [];

tiles.push(
  new Tile({
    id: 1,
    code: "CCRC",
    cells: [
      ["C2", "C2", "C2", "C2", "C2"],
      ["C2", "C2", "C2", "C2", "C2"],
      ["C2", "C2", "C2", "C2", "C2"],
      ["C2", "C2", "R1", "C2", "C2"],
      ["C2", "F3", "R1", "F4", "C2"],
    ],
    type: 1,
  }),
);

for (let id = 2; id <= 3; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CCRC",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["C2", "C2", "C2", "C2", "C2"],
        ["C2", "C2", "C2", "C2", "C2"],
        ["C2", "C2", "R1", "C2", "C2"],
        ["C2", "F3", "R1", "F4", "C2"],
      ],
      shield: true,
      type: 2,
    }),
  );
}

for (let id = 4; id <= 6; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFFC",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "F2"],
        ["C1", "C1", "C1", "F2", "F2"],
        ["C1", "C1", "F2", "F2", "F2"],
        ["C1", "F2", "F2", "F2", "F2"],
      ],
      type: 3,
    }),
  );
}

for (let id = 7; id <= 8; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFFC",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "F2"],
        ["C1", "C1", "C1", "F2", "F2"],
        ["C1", "C1", "F2", "F2", "F2"],
        ["C1", "F2", "F2", "F2", "F2"],
      ],
      shield: true,
      type: 4,
    }),
  );
}

for (let id = 9; id <= 11; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CRRC",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["C2", "C2", "C2", "C2", "F3"],
        ["C2", "C2", "C2", "F3", "R1"],
        ["C2", "C2", "F3", "R1", "F4"],
        ["C2", "F3", "R1", "F4", "F4"],
      ],
      type: 5,
    }),
  );
}

for (let id = 12; id <= 13; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CRRC",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["C2", "C2", "C2", "C2", "F3"],
        ["C2", "C2", "C2", "F3", "R1"],
        ["C2", "C2", "F3", "R1", "F4"],
        ["C2", "F3", "R1", "F4", "F4"],
      ],
      shield: true,
      type: 6,
    }),
  );
}

tiles.push(
  new Tile({
    id: 14,
    code: "FCFC",
    cells: [
      ["C1", "F2", "F2", "F2", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "F3", "F3", "F3", "C1"],
    ],
    type: 7,
  }),
);

for (let id = 15; id <= 16; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "FCFC",
      cells: [
        ["C1", "F2", "F2", "F2", "C1"],
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "F3", "F3", "F3", "C1"],
      ],
      shield: true,
      type: 8,
    }),
  );
}

for (let id = 17; id <= 18; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFFC",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["C2", "F3", "F3", "F3", "F3"],
        ["C2", "F3", "F3", "F3", "F3"],
        ["C2", "F3", "F3", "F3", "F3"],
        ["C2", "F3", "F3", "F3", "F3"],
      ],
      type: 9,
    }),
  );
}

for (let id = 19; id <= 21; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFCF",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["C2", "C2", "C2", "C2", "C2"],
      ],
      type: 10,
    }),
  );
}

for (let id = 22; id <= 26; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFFF",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
      ],
      type: 11,
    }),
  );
}

for (let id = 27; id <= 29; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CFRR",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["R1", "R1", "R1", "F3", "F3"],
        ["F4", "F4", "R1", "F3", "F3"],
        ["F4", "F4", "R1", "F3", "F3"],
      ],
      type: 12,
    }),
  );
}

for (let id = 30; id <= 32; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CRRF",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["F3", "F3", "R1", "R1", "R1"],
        ["F3", "F3", "R1", "F4", "F4"],
        ["F3", "F3", "R1", "F4", "F4"],
      ],
      type: 13,
    }),
  );
}

for (let id = 33; id <= 35; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CRRR",
      cells: [
        ["C4", "C4", "C4", "C4", "C4"],
        ["F5", "F5", "F5", "F5", "F5"],
        ["R1", "R1", "X0", "R2", "R2"],
        ["F6", "F6", "R3", "F7", "F7"],
        ["F6", "F6", "R3", "F7", "F7"],
      ],
      type: 14,
    }),
  );
}

for (let id = 36; id <= 39; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CRFR",
      cells: [
        ["C2", "C2", "C2", "C2", "C2"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["R1", "R1", "R1", "R1", "R1"],
        ["F4", "F4", "F4", "F4", "F4"],
        ["F4", "F4", "F4", "F4", "F4"],
      ],
      type: 15,
    }),
  );
}

for (let id = 40; id <= 47; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "RFRF",
      cells: [
        ["F3", "F3", "R1", "F4", "F4"],
        ["F3", "F3", "R1", "F4", "F4"],
        ["F3", "F3", "R1", "F4", "F4"],
        ["F3", "F3", "R1", "F4", "F4"],
        ["F3", "F3", "R1", "F4", "F4"],
      ],
      type: 16,
    }),
  );
}

for (let id = 48; id <= 56; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "FFRR",
      cells: [
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["R1", "R1", "R1", "F2", "F2"],
        ["F3", "F3", "R1", "F2", "F2"],
        ["F3", "F3", "R1", "F2", "F2"],
      ],
      type: 17,
    }),
  );
}

for (let id = 57; id <= 60; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "FRRR",
      cells: [
        ["F4", "F4", "F4", "F4", "F4"],
        ["F4", "F4", "F4", "F4", "F4"],
        ["R1", "R1", "X0", "R2", "R2"],
        ["F5", "F5", "R3", "F6", "F6"],
        ["F5", "F5", "R3", "F6", "F6"],
      ],
      type: 18,
    }),
  );
}

tiles.push(
  new Tile({
    id: 61,
    code: "RRRR",
    cells: [
      ["F5", "F5", "R4", "F6", "F6"],
      ["F5", "F5", "R4", "F6", "F6"],
      ["R1", "R1", "X0", "R2", "R2"],
      ["F8", "F8", "R3", "F7", "F7"],
      ["F8", "F8", "R3", "F7", "F7"],
    ],
    type: 19,
  }),
);

for (let id = 62; id <= 65; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "FFFF",
      cells: [
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "M1", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
        ["F2", "F2", "F2", "F2", "F2"],
      ],
      type: 20,
    }),
  );
}

for (let id = 66; id <= 67; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "FFRF",
      cells: [
        ["F3", "F3", "F3", "F3", "F3"],
        ["F3", "F3", "F3", "F3", "F3"],
        ["F3", "F3", "M1", "F3", "F3"],
        ["F3", "F3", "R2", "F3", "F3"],
        ["F3", "F3", "R2", "F3", "F3"],
      ],
      type: 21,
    }),
  );
}

tiles.push(
  new Tile({
    id: 68,
    code: "CCCC",
    cells: [
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
    ],
    shield: true,
    type: 22,
  }),
);

for (let id = 69; id <= 71; id++) {
  tiles.push(
    new Tile({
      id: id,
      code: "CCFC",
      cells: [
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "C1", "C1", "C1"],
        ["C1", "C1", "F2", "C1", "C1"],
        ["C1", "F2", "F2", "F2", "C1"],
      ],
      type: 23,
    }),
  );
}

tiles.push(
  new Tile({
    id: 72,
    code: "CCFC",
    cells: [
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "C1", "C1", "C1"],
      ["C1", "C1", "F2", "C1", "C1"],
      ["C1", "F2", "F2", "F2", "C1"],
    ],
    type: 24,
    shield: true,
  }),
);

export default class TileFactory {
  static get(id: number): Tile {
    return tiles[id - 1];
  }
  static getAll(): Tile[] {
    return tiles;
  }
}
