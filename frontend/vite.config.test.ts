import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";
import { createServiceWorker } from "./vite.config";

const origin = "https://lab.example";
const assetRequest = new Request(`${origin}/assets/board.js`);
const navigationRequest = {
  method: "GET",
  mode: "navigate",
  url: `${origin}/`,
} as const;

type WorkerRequest = typeof assetRequest | typeof navigationRequest;

type FetchEvent = {
  request: WorkerRequest;
  respondWith: (response: Promise<Response>) => void;
};

type MessageEvent = {
  data: { type: string; webgpu?: boolean };
  waitUntil: (work: Promise<void>) => void;
};

function requestUrl(request: string | WorkerRequest) {
  return typeof request === "string"
    ? new URL(request, origin).href
    : request.url;
}

function startWorker({
  bundle = {},
  cached,
  network,
  failure,
}: {
  bundle?: Parameters<typeof createServiceWorker>[0];
  cached?: Response;
  network: (request: string | WorkerRequest) => Promise<Response>;
  failure?: "open" | "put";
}) {
  const storageError = new DOMException("Cache is full", "QuotaExceededError");
  const responses = new Map<string, Response>();
  const match = vi.fn(async (request: string | WorkerRequest) => {
    return responses.get(requestUrl(request))?.clone() ?? cached;
  });
  const put = vi.fn(
    async (request: string | WorkerRequest, response: Response) => {
      const body = await response.arrayBuffer();
      responses.set(requestUrl(request), new Response(body));
    },
  );
  const open = vi.fn().mockResolvedValue({ match, put });

  if (failure === "open") open.mockRejectedValue(storageError);
  if (failure === "put") put.mockRejectedValue(storageError);

  const listeners = new Map<
    string,
    (event: FetchEvent | MessageEvent) => void
  >();
  runInNewContext(createServiceWorker(bundle), {
    caches: { match, open },
    fetch: network,
    Response,
    URL,
    self: {
      addEventListener: (
        type: string,
        handler: (event: FetchEvent | MessageEvent) => void,
      ) => {
        listeners.set(type, handler);
      },
      location: { origin },
    },
  });

  function request(request: WorkerRequest) {
    const respondWith = vi.fn<FetchEvent["respondWith"]>();
    listeners.get("fetch")!({ request, respondWith });
    return respondWith.mock.calls[0][0];
  }

  function warmCache(webgpu = false) {
    const waitUntil = vi.fn<MessageEvent["waitUntil"]>();
    listeners.get("message")!({
      data: { type: "CACHE_OPTIONAL_ASSETS", webgpu },
      waitUntil,
    });
    return waitUntil.mock.calls[0][0];
  }

  return { request, warmCache, match, open, put };
}

test.each(["open", "put"] as const)(
  "a failed cache %s still serves the downloaded asset",
  async (failure) => {
    const worker = startWorker({
      failure,
      network: async () => new Response("downloaded asset"),
    });

    expect(await (await worker.request(assetRequest)).text()).toBe(
      "downloaded asset",
    );
    expect(worker.open).toHaveBeenCalledOnce();
    if (failure === "put") expect(worker.put).toHaveBeenCalledOnce();
  },
);

test.each(["open", "put"] as const)(
  "a failed cache %s still serves fresh HTML",
  async (failure) => {
    const worker = startWorker({
      cached: new Response("cached HTML"),
      failure,
      network: async () => new Response("fresh HTML"),
    });

    expect(await (await worker.request(navigationRequest)).text()).toBe(
      "fresh HTML",
    );
    expect(worker.match).not.toHaveBeenCalled();
    expect(worker.open).toHaveBeenCalledOnce();
    if (failure === "put") expect(worker.put).toHaveBeenCalledOnce();
  },
);

test("a failed navigation fetch serves cached HTML", async () => {
  const worker = startWorker({
    cached: new Response("cached HTML"),
    network: async () => {
      throw new TypeError("Network unavailable");
    },
  });

  expect(await (await worker.request(navigationRequest)).text()).toBe(
    "cached HTML",
  );
  expect(worker.match).toHaveBeenCalledWith("/");
  expect(worker.open).not.toHaveBeenCalled();
});

test("limits the cold-cache queue and shares a background fetch with a page request", async () => {
  const blocked = new Map<string, () => void>();
  let holdBackground = true;
  const network = vi.fn(async (request: string | WorkerRequest) => {
    const url = requestUrl(request);
    if (holdBackground && typeof request === "string") {
      await new Promise<void>((resolve) => blocked.set(url, resolve));
      blocked.delete(url);
    }
    return new Response(url);
  });
  const worker = startWorker({ network });
  const warming = worker.warmCache();
  expect(worker.warmCache()).toBe(warming);

  try {
    await vi.waitFor(() => expect(blocked.size).toBe(2));
    expect(network).toHaveBeenCalledTimes(2);

    const [inFlightUrl] = blocked.keys();
    const shared = worker.request(new Request(inFlightUrl));
    const queuedUrl = `${origin}/icons/icon-maskable-512.png`;
    const direct = await worker.request(new Request(queuedUrl));
    expect(await direct.text()).toBe(queuedUrl);
    expect(network).toHaveBeenCalledTimes(3);

    blocked.get(inFlightUrl)!();
    expect(await (await shared).text()).toBe(inFlightUrl);
    await vi.waitFor(() => expect(network).toHaveBeenCalledTimes(4));
    expect(blocked.size).toBe(2);

    holdBackground = false;
    for (const release of blocked.values()) release();
    await warming;

    for (const url of [inFlightUrl, queuedUrl]) {
      const requests = network.mock.calls.filter(
        ([request]) => requestUrl(request) === url,
      );
      expect(requests).toHaveLength(1);
    }
    const downloads = network.mock.calls.length;
    await worker.warmCache();
    expect(network).toHaveBeenCalledTimes(downloads);
  } finally {
    holdBackground = false;
    for (const release of blocked.values()) release();
    await warming;
  }
});

test("continues the optional queue after rejected cache writes", async () => {
  const network = vi.fn(async () => new Response("downloaded asset"));
  const worker = startWorker({ failure: "put", network });

  await worker.warmCache();

  expect(network.mock.calls.length).toBeGreaterThan(2);
});

test("leaves the standalone About document out of optional cache warmup", async () => {
  const about = "about/index.html";
  const network = vi.fn(async () => new Response("downloaded asset"));
  const worker = startWorker({
    network,
    bundle: {
      [about]: { type: "asset", source: "<html>About</html>" },
    },
  });

  await worker.warmCache();

  expect(network).toHaveBeenCalledWith("/icons/icon-maskable-512.png");
  expect(network).not.toHaveBeenCalledWith(`/${about}`);
});

test("downloads AI files last and serves them offline after warmup", async () => {
  const network = vi.fn(
    async (request: string | WorkerRequest) =>
      new Response(requestUrl(request)),
  );
  const worker = startWorker({ network });
  await worker.warmCache();
  expect(
    network.mock.calls.some(([request]) =>
      requestUrl(request).includes("/webgpu/"),
    ),
  ).toBe(false);
  await worker.warmCache(true);
  const urls = network.mock.calls.map(([request]) => requestUrl(request));
  const ai = urls.filter((url) => url.startsWith(origin + "/ai/"));
  expect(ai).toContain(origin + "/ai/worker.mjs");
  for (const file of [
    "webgpu/model.onnx",
    "webgpu/model.json",
    "webgpu/ort.webgpu.bundle.min.mjs",
    "webgpu/ort-wasm-simd-threaded.asyncify.wasm",
    "lite.onnx",
    "lite.json",
    "ccarcassonne_core.wasm",
    "ort-wasm-simd-threaded.wasm",
  ]) {
    expect(ai.some((url) => url.endsWith("/" + file))).toBe(true);
  }
  expect(urls.slice(-ai.length)).toEqual(ai);
  network.mockRejectedValue(new TypeError("Offline"));
  for (const url of ai) {
    expect(await (await worker.request(new Request(url))).text()).toBe(url);
  }
  expect(network).toHaveBeenCalledTimes(urls.length);
});
