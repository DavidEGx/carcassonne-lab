class Tile {
  id: number;
  cells: [string, string, string, string, string][];
  code: string;
  shield: boolean;
  type: number;

  constructor(args: {
    id: number;
    cells: [string, string, string, string, string][];
    code: string;
    shield?: boolean;
    type: number;
  }) {
    this.id = args.id;
    this.cells = args.cells;
    this.code = args.code;
    this.shield = args.shield || false;
    this.type = args.type;
  }

  toString() {
    let str = "";
    for (const row of this.cells) {
      for (const cell of row) {
        switch (cell[0]) {
          case "C":
            str += "🟫";
            break;
          case "F":
            str += "🟩";
            break;
          case "R":
            str += "⬜";
            break;
          case "M":
            str += "🟪";
            break;
          case "X":
            str += "🔳";
        }
      }
      str += "\n";
    }
    return str;
  }
}

export default Tile;
