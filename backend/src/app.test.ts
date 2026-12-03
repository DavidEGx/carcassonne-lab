import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import Database from "better-sqlite3";
import { createBetterSqliteCatalogDb } from "../db/sqliteCatalogDb";
import { populateDb } from "./catalog.fixture";
import { buildApp } from "./app";
import { createCatalogService } from "./catalogService";

describe("catalog API", () => {
  let db: Database.Database;
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;
  let service: ReturnType<typeof createCatalogService>;

  beforeEach(async () => {
    db = new Database(":memory:");
    populateDb(db);
    service = createCatalogService(createBetterSqliteCatalogDb(db));
    await service.refreshTournamentNavigationCache();
    app = await buildApp(service);
  });

  afterEach(async () => {
    await app?.close();
    db.close();
  });

  test("returns health status", async () => {
    const response = await app!.inject("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  test("allows API requests only from configured browser origins", async () => {
    await app!.close();
    app = await buildApp(
      createCatalogService(createBetterSqliteCatalogDb(db)),
      {
        corsAllowedOrigins: ["https://carcassonne.example"],
      },
    );

    const allowedResponse = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "https://carcassonne.example" },
    });
    expect(allowedResponse.statusCode).toBe(200);
    expect(allowedResponse.headers["access-control-allow-origin"]).toBe(
      "https://carcassonne.example",
    );

    const preflightResponse = await app.inject({
      method: "OPTIONS",
      url: "/api/games",
      headers: {
        origin: "https://carcassonne.example",
        "access-control-request-method": "GET",
      },
    });
    expect(preflightResponse.statusCode).toBe(204);
    expect(preflightResponse.headers["access-control-allow-origin"]).toBe(
      "https://carcassonne.example",
    );
    expect(preflightResponse.headers["access-control-allow-methods"]).toContain(
      "GET",
    );

    const disallowedResponse = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "https://untrusted.example" },
    });
    expect(disallowedResponse.statusCode).toBe(200);
    expect(
      disallowedResponse.headers["access-control-allow-origin"],
    ).toBeUndefined();
  });

  test("returns player suggestions", async () => {
    const response = await app!.inject("/api/players?prefix=car");

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      { id: "BGA:p-carmen", name: "Carmen R." },
    ]);
  });

  test("accepts multiple selected player ids", async () => {
    const response = await app!.inject(
      "/api/games?playerIds=BGA%3Ap-alicia&playerIds=BGA%3Ap-carmen",
    );

    expect(response.statusCode).toBe(200);
    expect(
      response.json().games.map((game: { id: string }) => game.id),
    ).toEqual(["3"]);
  });

  test.each(["page", "pageSize"])(
    "rejects invalid %s values with HTTP 400",
    async (parameter) => {
      const invalid = [
        "1.5",
        "1.0000000000000001",
        "0",
        "-1",
        "9007199254740992",
        "Infinity",
        "abc",
        "",
      ];
      const queries = invalid.map(
        (value) => new URLSearchParams([[parameter, value]]),
      );
      queries.push(
        new URLSearchParams([
          [parameter, "1"],
          [parameter, "2"],
        ]),
      );

      for (const query of queries) {
        const response = await app!.inject(`/api/games?${query}`);
        expect(response.statusCode, query.toString()).toBe(400);
        expect(response.json()).toEqual({
          error: `${parameter} must be a positive safe integer`,
        });
      }
    },
  );

  test("keeps the pagination defaults and honors a valid page and page size", async () => {
    const defaults = await app!.inject("/api/games");
    expect(defaults.statusCode).toBe(200);
    expect(defaults.json()).toMatchObject({ page: 1, pageSize: 25 });

    const page = await app!.inject("/api/games?page=2&pageSize=1");
    expect(page.statusCode).toBe(200);
    expect(page.json()).toMatchObject({ page: 2, pageSize: 1 });
    expect(page.json().games).toHaveLength(1);
  });

  test("accepts the largest safe integers and caps the page size", async () => {
    const max = Number.MAX_SAFE_INTEGER;
    const response = await app!.inject(
      `/api/games?page=${max}&pageSize=${max}`,
    );

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      page: max,
      pageSize: 100,
      games: [],
    });
  });

  test("compresses large responses with Brotli and gzip fallback", async () => {
    const brotliResponse = await app!.inject({
      method: "GET",
      url: "/api/games?page=1&pageSize=25",
      headers: { "accept-encoding": "br, gzip" },
    });

    expect(brotliResponse.statusCode).toBe(200);
    expect(brotliResponse.headers["content-encoding"]).toBe("br");
    expect(brotliResponse.headers.vary).toContain("accept-encoding");
    expect(
      JSON.parse(brotliDecompressSync(brotliResponse.rawPayload).toString()),
    ).toEqual(expect.objectContaining({ games: expect.any(Array) }));

    const gzipResponse = await app!.inject({
      method: "GET",
      url: "/api/games?page=1&pageSize=25",
      headers: { "accept-encoding": "gzip" },
    });

    expect(gzipResponse.statusCode).toBe(200);
    expect(gzipResponse.headers["content-encoding"]).toBe("gzip");
    expect(JSON.parse(gunzipSync(gzipResponse.rawPayload).toString())).toEqual(
      expect.objectContaining({ games: expect.any(Array) }),
    );
  });

  test("returns 404 for an unknown game", async () => {
    const response = await app!.inject("/api/games/unknown");

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: "Game not found" });
  });

  test("keeps navigation off the API and returns tournament games", async () => {
    const navigationResponse = await app!.inject("/api/tournament-navigation");
    expect(navigationResponse.statusCode).toBe(404);

    const navigation = await service.getTournamentNavigation();
    const tournament = navigation.tournaments.find(
      (candidate: { id: string }) => candidate.id === "spain-league",
    )!;
    expect(tournament.editions[0]).toMatchObject({
      id: "spain-league-2025-2026",
      rootStructureId: 1,
    });
    expect(tournament.editions[0].structure).toEqual([
      {
        id: 1,
        name: "League phase",
        navigationMode: "normal",
        gameCount: 0,
        duelCount: 0,
        children: [
          {
            id: 2,
            name: "Round 1",
            navigationMode: "normal",
            gameCount: 2,
            duelCount: 2,
            children: [],
          },
          {
            id: 3,
            name: "Round 2",
            navigationMode: "normal",
            gameCount: 1,
            duelCount: 1,
            children: [],
          },
        ],
      },
    ]);

    const gamesResponse = await app!.inject(
      "/api/editions/spain-league-2025-2026/structure/2/games",
    );

    expect(gamesResponse.statusCode).toBe(200);
    expect(gamesResponse.headers["cache-control"]).toBe("public, max-age=3600");
    expect(gamesResponse.json()).toHaveLength(2);
    expect(gamesResponse.json()[0]).not.toHaveProperty("replayAvailable");
    expect(gamesResponse.json()[0]).not.toHaveProperty("stackString");
    expect(gamesResponse.json()[0]).not.toHaveProperty("gameString");
    expect(gamesResponse.json()[0]).not.toHaveProperty("tournamentName");
    expect(gamesResponse.json()[0]).not.toHaveProperty("tournamentEditionName");
    expect(gamesResponse.json()[0]).not.toHaveProperty(
      "tournamentStructureName",
    );

    const gameResponse = await app!.inject("/api/games/1");

    expect(gameResponse.statusCode).toBe(200);
    expect(gameResponse.json()).toMatchObject({
      id: "1",
      replayAvailable: true,
      position: 0,
      version: 0,
    });
    expect(gameResponse.json().stackString).toEqual(expect.any(String));
    expect(gameResponse.json().gameString).toEqual(expect.any(String));
  });

  test("serves public pages and returns the 404 page for unknown routes", async () => {
    const frontendDistPath = mkdtempSync(join(tmpdir(), "carcassonne-dist-"));
    writeFileSync(join(frontendDistPath, "index.html"), "<main>App</main>");
    writeFileSync(join(frontendDistPath, "404.html"), "<main>Missing</main>");
    mkdirSync(join(frontendDistPath, "about"));
    writeFileSync(
      join(frontendDistPath, "about/index.html"),
      "<main>About</main>",
    );
    writeFileSync(join(frontendDistPath, "logo.png"), "logo");
    mkdirSync(join(frontendDistPath, "assets"));
    writeFileSync(join(frontendDistPath, "assets", "app-abc123.js"), "app");

    const staticApp = await buildApp(
      createCatalogService(createBetterSqliteCatalogDb(db)),
      {
        frontendDistPath,
        serveFrontend: true,
      },
    );

    try {
      const rootResponse = await staticApp.inject("/");
      expect(rootResponse.statusCode).toBe(200);
      expect(rootResponse.body).toBe("<main>App</main>");
      expect(rootResponse.headers["cache-control"]).toBe(
        "no-store, no-cache, must-revalidate, proxy-revalidate",
      );

      const aboutResponse = await staticApp.inject("/about/");
      expect(aboutResponse.statusCode).toBe(200);
      expect(aboutResponse.body).toBe("<main>About</main>");
      expect(aboutResponse.headers["cache-control"]).toBe(
        "no-store, no-cache, must-revalidate, proxy-revalidate",
      );

      const aboutRedirectResponse = await staticApp.inject("/about");
      expect(aboutRedirectResponse.statusCode).toBe(308);
      expect(aboutRedirectResponse.headers.location).toBe("/about/");

      const robotsResponse = await staticApp.inject({
        method: "GET",
        url: "/robots.txt",
        headers: {
          host: "example.test",
          "x-forwarded-proto": "https",
        },
      });
      expect(robotsResponse.statusCode).toBe(200);
      expect(robotsResponse.headers["cache-control"]).toBe(
        "public, max-age=3600",
      );
      expect(robotsResponse.body).toContain("Disallow: /api/");
      expect(robotsResponse.body).toContain(
        "Sitemap: https://example.test/sitemap.xml",
      );

      const sitemapResponse = await staticApp.inject({
        method: "GET",
        url: "/sitemap.xml",
        headers: {
          host: "example.test",
          "x-forwarded-proto": "https",
        },
      });
      expect(sitemapResponse.statusCode).toBe(200);
      expect(sitemapResponse.headers["content-type"]).toContain(
        "application/xml",
      );
      expect(sitemapResponse.body).toContain(
        "<loc>https://example.test/</loc>",
      );
      expect(sitemapResponse.body).toContain("https://example.test/about/");
      expect(sitemapResponse.body).toContain(
        "https://example.test/tournaments/carcassonne-spain-league/",
      );
      expect(sitemapResponse.body).toContain(
        "https://example.test/tournaments/carcassonne-spain-league/2025-2026/league-phase-round-1-2/",
      );

      const tournamentsRedirectResponse =
        await staticApp.inject("/tournaments");
      expect(tournamentsRedirectResponse.statusCode).toBe(308);
      expect(tournamentsRedirectResponse.headers.location).toBe(
        "/tournaments/",
      );

      const tournamentsResponse = await staticApp.inject("/tournaments/");
      expect(tournamentsResponse.statusCode).toBe(200);
      expect(tournamentsResponse.headers["cache-control"]).toBe(
        "public, max-age=3600",
      );
      expect(tournamentsResponse.body).toContain(
        "Carcassonne tournament replays and results",
      );
      expect(tournamentsResponse.body).toContain(
        '<meta property="og:type" content="website" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<meta name="twitter:card" content="summary_large_image" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<meta property="og:image" content="https://www.carcassonnelab.com/images/carcassonne-lab-preview-v3.jpg" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<link rel="canonical" href="https://www.carcassonnelab.com/tournaments/" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<meta property="og:image:width" content="1200" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<meta property="og:image:height" content="630" />',
      );
      expect(tournamentsResponse.body).toContain(
        '<meta name="twitter:image:alt" content="Carcassonne Lab logo beside an illustrated landscape of tiles" />',
      );
      expect(tournamentsResponse.body).toContain(
        'href="/tournaments/carcassonne-spain-league/"',
      );

      const tournamentResponse = await staticApp.inject(
        "/tournaments/carcassonne-spain-league/",
      );
      expect(tournamentResponse.statusCode).toBe(200);
      expect(tournamentResponse.body).toContain(
        "<h1>Carcassonne Spain League</h1>",
      );
      expect(tournamentResponse.body).toContain(
        'href="/tournaments/carcassonne-spain-league/2025-2026/"',
      );

      const editionResponse = await staticApp.inject(
        "/tournaments/carcassonne-spain-league/2025-2026/",
      );
      expect(editionResponse.statusCode).toBe(200);
      expect(editionResponse.body).toContain("Stages and results");
      expect(editionResponse.body).toContain(
        'href="/tournaments/carcassonne-spain-league/2025-2026/league-phase-round-1-2/"',
      );

      const stageResponse = await staticApp.inject(
        "/tournaments/carcassonne-spain-league/2025-2026/league-phase-round-1-2/",
      );
      expect(stageResponse.statusCode).toBe(200);
      expect(stageResponse.body).toContain("League phase · Round 1");
      expect(stageResponse.body).toContain("Alicia M.");
      expect(stageResponse.body).toContain('href="/#/catalog/1"');

      const stageCanonicalResponse = await staticApp.inject(
        "/tournaments/carcassonne-spain-league/2025-2026/wrong-name-2/",
      );
      expect(stageCanonicalResponse.statusCode).toBe(308);
      expect(stageCanonicalResponse.headers.location).toBe(
        "/tournaments/carcassonne-spain-league/2025-2026/league-phase-round-1-2/",
      );

      const missingTournamentResponse = await staticApp.inject(
        "/tournaments/not-a-tournament/",
      );
      expect(missingTournamentResponse.statusCode).toBe(404);
      expect(missingTournamentResponse.body).toBe("<main>Missing</main>");

      const missingResponse = await staticApp.inject("/catalog/123");
      expect(missingResponse.statusCode).toBe(404);
      expect(missingResponse.body).toBe("<main>Missing</main>");

      const assetResponse = await staticApp.inject("/assets/app-abc123.js");
      expect(assetResponse.statusCode).toBe(200);
      expect(assetResponse.headers["cache-control"]).toBe(
        "public, max-age=31536000, immutable",
      );

      const logoResponse = await staticApp.inject("/logo.png");
      expect(logoResponse.statusCode).toBe(200);
      expect(logoResponse.headers["cache-control"]).toBe(
        "public, max-age=0, must-revalidate",
      );

      const apiResponse = await staticApp.inject("/api/missing");
      expect(apiResponse.statusCode).toBe(404);
      expect(apiResponse.json()).toEqual({ error: "Not found" });
    } finally {
      await staticApp.close();
      rmSync(frontendDistPath, { recursive: true, force: true });
    }
  });
});
