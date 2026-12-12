// Run from the repository root with node --import tsx scripts/test-review-ai.mjs
import assert from "node:assert/strict";
import Game from "../frontend/src/model/Game.ts";
import Stack from "../frontend/src/model/Stack.ts";
import TileFactory from "../frontend/src/model/Tile/TileFactory.ts";
import { aiPosition, labMove } from "../frontend/src/model/aiPosition.ts";
import { loadCcarcassonne } from "../frontend/public/ai/a71d2ab-ort1.31.1/ccarcassonne.mjs";
import { replay } from "../frontend/public/ai/worker.mjs";
const cc = await loadCcarcassonne();
let seed = 123;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
for (let n = 0; n < 10; n++) {
  const tiles = [...TileFactory.getAll()];
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  const g = new Game(new Stack(tiles), [], []),
    s = new cc.Game();
  while (g.stack.tiles.length) {
    const tile = g.stack.tiles[0],
      position = aiPosition(g, tile);
    s.draw(position.type);
    const copy = replay(cc, position);
    assert.deepEqual(copy.info(), s.info());
    copy.free();
    if (s.phase !== 1) {
      g.discardTile();
      continue;
    }
    const moves = s.legalMoves();
    const m = moves[Math.floor(random() * moves.length)],
      a = labMove(tile, cc.unpackMove(m));
    assert.ok(
      g.board.canPlaceTile({ ...a, tile }),
      JSON.stringify({ type: position.type, a, m }),
    );
    const p = g.placeTile({ ...a, tile });
    assert.ok(
      !a.position || a.position in g.availableMeepleSpots,
      JSON.stringify({ a, m, spots: g.availableMeepleSpots }),
    );
    g.placeMeeple(p, a.position);
    g.score();
    s.apply(m);
    const last = aiPosition(g, tile).history.at(-1).move;
    assert.equal(
      cc.packMove(...last),
      m,
      JSON.stringify({ a, last, move: cc.unpackMove(m) }),
    );
  }
  s.free();
}
