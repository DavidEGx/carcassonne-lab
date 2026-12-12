import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, searchForWorkspaceRoot, type Plugin } from "vite";
import type { OutputAsset, OutputBundle, OutputChunk } from "rolldown";
import react from "@vitejs/plugin-react";

const OFFLINE_CACHE_PREFIX = "carcassonne-sandbox-";
const OPTIONAL_CACHE_MESSAGE = "CACHE_OPTIONAL_ASSETS";
const FRONTEND_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIRECTORY = resolve(FRONTEND_DIRECTORY, "public");
const privateTileArtwork = process.env.CARCASSONNE_PRIVATE_TILE_ART;

function collectPublicAssetUrls(directory = PUBLIC_DIRECTORY): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);

    if (entry.isDirectory()) {
      return collectPublicAssetUrls(path);
    }

    return [`/${relative(PUBLIC_DIRECTORY, path).replaceAll("\\", "/")}`];
  });
}

const PUBLIC_ASSET_URLS = collectPublicAssetUrls().sort();

type ViteOutputChunk = Pick<
  OutputChunk,
  "type" | "fileName" | "name" | "isEntry" | "code" | "imports"
> & {
  viteMetadata?: {
    importedCss?: Set<string>;
  };
};

type ServiceWorkerOutput =
  Pick<OutputAsset, "type" | "source"> | ViteOutputChunk;
type ServiceWorkerBundle = Record<string, ServiceWorkerOutput>;

function sourceBytes(output: ServiceWorkerOutput) {
  return output.type === "chunk" ? output.code : output.source;
}

function collectCriticalCacheUrls(bundle: ServiceWorkerBundle) {
  const urls = new Set(["/"]);
  const pendingChunks = Object.values(bundle).filter(
    (output): output is ViteOutputChunk =>
      output.type === "chunk" && output.isEntry && output.name === "app",
  );

  for (const chunk of pendingChunks) {
    urls.add(`/${chunk.fileName}`);

    for (const cssFile of chunk.viteMetadata?.importedCss ?? []) {
      urls.add(`/${cssFile}`);
    }

    for (const importedFile of chunk.imports) {
      const importedChunk = bundle[importedFile];
      if (importedChunk?.type === "chunk" && !urls.has(`/${importedFile}`)) {
        pendingChunks.push(importedChunk);
      }
    }
  }

  for (const fileName of Object.keys(bundle)) {
    if (/^assets\/material-symbols-outlined-.*\.woff2$/.test(fileName)) {
      urls.add(`/${fileName}`);
    }
  }

  return urls;
}

function optionalCachePriority(url: string) {
  if (url.includes("/webgpu/")) return 5;
  if (url.startsWith("/ai/")) return 4;
  if (url.includes("/tiles_")) return 0;
  if (url.endsWith(".woff2")) return 1;
  if (url.startsWith("/icons/")) return 3;
  return 2;
}

export function createServiceWorker(bundle: ServiceWorkerBundle) {
  const buildHash = createHash("sha256");
  const emittedFiles = Object.entries(bundle)
    // The standalone About document uses normal browser navigation.
    .filter(
      ([fileName]) => fileName !== "sw.js" && fileName !== "about/index.html",
    )
    .sort(([left], [right]) => left.localeCompare(right));

  for (const [fileName, output] of emittedFiles) {
    buildHash.update(fileName);
    buildHash.update(sourceBytes(output));
  }

  for (const url of PUBLIC_ASSET_URLS) {
    buildHash.update(url);
    buildHash.update(readFileSync(resolve(PUBLIC_DIRECTORY, url.slice(1))));
  }

  const cacheName = `${OFFLINE_CACHE_PREFIX}${buildHash.digest("hex").slice(0, 12)}`;
  const allCacheUrls = [
    "/",
    ...PUBLIC_ASSET_URLS,
    ...emittedFiles
      .map(([fileName]) => `/${fileName}`)
      .filter((url) => url !== "/index.html"),
  ];
  const reusableCacheUrls = emittedFiles
    .map(([fileName]) => `/${fileName}`)
    .filter((url) => url.startsWith("/assets/"))
    .concat(
      PUBLIC_ASSET_URLS.filter((url) =>
        url.startsWith("/ai/a71d2ab-ort1.31.1/"),
      ),
    );
  const criticalUrls = collectCriticalCacheUrls(bundle);
  const criticalCacheUrls = allCacheUrls.filter((url) => criticalUrls.has(url));
  const optionalCacheUrls = allCacheUrls
    .filter((url) => !criticalUrls.has(url))
    .sort(
      (left, right) =>
        optionalCachePriority(left) - optionalCachePriority(right),
    );

  return `const CACHE_NAME = ${JSON.stringify(cacheName)};
const CACHE_PREFIX = ${JSON.stringify(OFFLINE_CACHE_PREFIX)};
const OPTIONAL_CACHE_MESSAGE = ${JSON.stringify(OPTIONAL_CACHE_MESSAGE)};
const CRITICAL_CACHE_URLS = ${JSON.stringify(criticalCacheUrls, null, 2)};
const OPTIONAL_CACHE_URLS = ${JSON.stringify(optionalCacheUrls, null, 2)};
const OPTIONAL_CACHE_CONCURRENCY = 2;
const REUSABLE_CACHE_URLS = ${JSON.stringify(reusableCacheUrls, null, 2)};

async function reusePreviousAssets(cache) {
  const previousCacheNames = (await caches.keys()).filter(
    (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
  );
  const previousCaches = await Promise.all(
    previousCacheNames.map((name) => caches.open(name)),
  );

  await Promise.all(
    REUSABLE_CACHE_URLS.map(async (url) => {
      for (const previousCache of previousCaches) {
        const response = await previousCache.match(url);
        if (response) {
          await cache.put(url, response);
          return;
        }
      }
    }),
  );
}

async function cacheCriticalAssets() {
  const cache = await caches.open(CACHE_NAME);
  await reusePreviousAssets(cache);

  await Promise.all(
    CRITICAL_CACHE_URLS.map(async (url) => {
      if (!(await cache.match(url))) {
        await cache.add(url);
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheCriticalAssets().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

let optionalCachePromise;
const pendingAssetRequests = new Map();

async function tryCacheResponse(key, response) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, response.clone());
  } catch {
    // Serve the network response even when storage is unavailable or full.
  }
}

function fetchAndCache(request) {
  const requestUrl =
    typeof request === "string"
      ? new URL(request, self.location.origin).href
      : request.url;
  const pendingRequest = pendingAssetRequests.get(requestUrl);
  if (pendingRequest) {
    return pendingRequest;
  }

  const fetchPromise = fetch(request)
    .then(async (response) => {
      if (response.ok || response.type === "opaque") {
        await tryCacheResponse(request, response);
      }
      return response;
    })
    .finally(() => pendingAssetRequests.delete(requestUrl));

  pendingAssetRequests.set(requestUrl, fetchPromise);
  return fetchPromise;
}

async function cacheOptionalAssets(webgpu) {
  const cache = await caches.open(CACHE_NAME);
  let nextIndex = 0;

  async function cacheNextAssets() {
    while (nextIndex < OPTIONAL_CACHE_URLS.length) {
      const url = OPTIONAL_CACHE_URLS[nextIndex++];
      if (!webgpu && url.includes("/webgpu/")) continue;
      try {
        if (!(await cache.match(url))) {
          await fetchAndCache(url);
        }
      } catch {
        // A later page visit will retry assets that could not be cached.
      }
    }
  }

  const workerCount = Math.min(OPTIONAL_CACHE_CONCURRENCY, OPTIONAL_CACHE_URLS.length);
  await Promise.all(Array.from({ length: workerCount }, cacheNextAssets));
}

function cacheOptionalAssetsOnce(webgpu) {
  if (!optionalCachePromise) {
    optionalCachePromise = cacheOptionalAssets(webgpu).finally(() => {
      optionalCachePromise = undefined;
    });
  }
  return optionalCachePromise;
}

self.addEventListener("message", (event) => {
  if (event.data?.type !== OPTIONAL_CACHE_MESSAGE) return;
  event.waitUntil(cacheOptionalAssetsOnce(event.data.webgpu));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  return (await fetchAndCache(request)).clone();
}

async function appShell(request) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    return (await caches.match("/")) || Response.error();
  }

  if (response.ok) {
    await tryCacheResponse("/", response);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    if (url.pathname !== "/") return;
    event.respondWith(appShell(request));
    return;
  }

  if (
    url.origin === self.location.origin ||
    request.destination === "font" ||
    request.destination === "style"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
`;
}

function offlineServiceWorker(): Plugin {
  return {
    name: "offline-service-worker",
    apply: "build",
    // Inspect the final assets after Vite removes CSS-only JS placeholders.
    enforce: "post",
    generateBundle(_options: unknown, bundle: OutputBundle) {
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: createServiceWorker(bundle),
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), offlineServiceWorker()],
  build: {
    rollupOptions: {
      input: {
        app: resolve(FRONTEND_DIRECTORY, "index.html"),
        about: resolve(FRONTEND_DIRECTORY, "about/index.html"),
        notFound: resolve(FRONTEND_DIRECTORY, "404.html"),
      },
    },
  },
  server: {
    ...(privateTileArtwork
      ? {
          fs: {
            allow: [
              searchForWorkspaceRoot(FRONTEND_DIRECTORY),
              resolve(privateTileArtwork, "c1"),
              resolve(privateTileArtwork, "c2"),
            ],
          },
        }
      : {}),
    proxy: {
      "/api": "http://127.0.0.1:3001",
      "/robots.txt": "http://127.0.0.1:3001",
      "/sitemap.xml": "http://127.0.0.1:3001",
      "/tournaments": "http://127.0.0.1:3001",
    },
  },
});
