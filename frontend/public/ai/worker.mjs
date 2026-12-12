/* global URL, fetch, performance, postMessage, setTimeout */
import { loadCcarcassonne } from "./a71d2ab-ort1.31.1/ccarcassonne.mjs";

const base = new URL("./a71d2ab-ort1.31.1/", import.meta.url);
async function load(full) {
  if (full && !(await globalThis.navigator.gpu?.requestAdapter()))
    throw Error("WebGPU unavailable");
  const dir = full ? new URL("webgpu/", base) : base;
  const name = full ? "model" : "lite";
  const ort = full
    ? await import("./a71d2ab-ort1.31.1/webgpu/ort.webgpu.bundle.min.mjs")
    : await import("./a71d2ab-ort1.31.1/ort.wasm.bundle.min.mjs");
  ort.env.wasm.numThreads = 1;
  const [cc, meta, net] = await Promise.all([
    loadCcarcassonne(),
    fetch(new URL(name + ".json", dir)).then((r) => r.json()),
    ort.InferenceSession.create(new URL(name + ".onnx", dir).href, {
      executionProviders: full
        ? [{ name: "webgpu", storageBufferCacheMode: "lazyRelease" }]
        : ["wasm"],
      enableCpuMemArena: false,
      enableMemPattern: false,
    }),
  ]);
  if (cc.fingerprint !== meta.observation_fingerprint)
    throw Error("Incompatible model");
  return {
    cc,
    net,
    ort,
    batchSize: meta.search.leafBatch,
    search: new cc.SearchSession(meta.search),
  };
}

export function replay(cc, { history, type }) {
  const game = new cc.Game();
  try {
    for (const draw of history) {
      if (game.draw(draw.type) !== Boolean(draw.move))
        throw Error("Unexpected discard");
      if (draw.move) {
        const [x, y, rotation, slot] = draw.move;
        if (slot < 0) throw Error("Unknown meeple");
        game.apply(cc.packMove(x, y, rotation % cc.numRot(draw.type), slot));
      }
    }
    game.draw(type);
    return game;
  } catch (error) {
    game.free();
    throw error;
  }
}

// Keep one tree across all three updates. Time limits also bound CPU use
// on devices where a batch takes much longer than on desktop.
const stages = [
  { sims: 32, ms: 300 },
  { sims: 256, ms: 1500 },
  { sims: 3200, ms: 10000 },
];

// The full network expands every legal root move. Bound the size of
// each inference to avoid allocating a GPU buffer for the entire root.
async function evaluate({ ort, net, batchSize }, b) {
  const { t, n } = b;
  for (let i = 0; i < n; i += batchSize) {
    const end = Math.min(n, i + batchSize);
    const rows = end - i;
    const out = await net.run({
      tokens: new ort.Tensor(
        "float32",
        b.tokens.subarray(i * t * 88, end * t * 88),
        [rows, t, 88],
      ),
      coords: new ort.Tensor(
        "int32",
        b.coords.subarray(i * t * 2, end * t * 2),
        [rows, t, 2],
      ),
      n_tokens: new ort.Tensor("int32", b.nTokens.subarray(i, end), [rows]),
      globals: new ort.Tensor("float32", b.globals.subarray(i * 60, end * 60), [
        rows,
        60,
      ]),
    });
    if (pending) return;
    b.policy.set(out.policy.data, i * t * 56);
    b.value.set(out.value.data, i);
  }
}

async function suggest(engine, { id, position, full }) {
  const { cc, search } = engine;
  const game = replay(cc, position);
  try {
    if (game.phase !== 1) return postMessage({ id, move: null });
    const legal = game.legalMoves();
    if (legal.length === 1)
      return postMessage({ id, move: cc.unpackMove(legal[0]) });
    search.setRoot(0, game, stages.at(-1).sims);
    const start = performance.now();
    // Only publish the full search once complete, so its early guesses
    // cannot replace an already refined Lite suggestion.
    let next = full ? stages.length - 1 : 0;
    let lastYield = start;
    while (!pending) {
      const b = search.collect();
      await evaluate(engine, b);
      if (pending) return;
      search.applyLogits(b.policy, b.value);
      const now = performance.now();
      const sims = search.simulations(0);
      const done = search.allDone();
      if (done || sims >= stages[next].sims || now - start >= stages[next].ms) {
        // Avoid overriding a deep Lite result on severely limited GPUs.
        if (full && !done && sims < stages[0].sims) return;
        const move = search.root(0).bestMove;
        if (!legal.includes(move)) throw Error("Invalid result");
        postMessage({ id, move: cc.unpackMove(move), sims });
        if (done || ++next === stages.length) return;
      }
      // WASM inference can resolve synchronously. Let queued position
      // changes interrupt this search even on a single-threaded runtime.
      if (now - lastYield >= 50) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        lastYield = now;
      }
    }
  } finally {
    game.free();
  }
}

let engine,
  pending,
  busy = false;
globalThis.onmessage = async ({ data }) => {
  pending = data;
  if (busy) return;
  busy = true;
  while (pending) {
    const request = pending;
    pending = null;
    if (!request.position) continue;
    try {
      engine ??= await load(request.full);
      if (!pending) await suggest(engine, request);
    } catch (error) {
      console.error(error);
      postMessage({ id: request.id, error: true });
    }
  }
  busy = false;
};
