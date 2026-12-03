import { resolve } from "node:path";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import fastifyCompress from "@fastify/compress";
import fastifyCors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import type { GameSearchQuery } from "@carcassonne-lab/shared";
import { BACKEND_ROOT } from "../runtimePaths.js";
import { createCatalogService } from "./catalogService.js";
import {
  findPublicTournament,
  findPublicTournamentEdition,
  findPublicTournamentStage,
  publicTournamentEditionPath,
  publicTournamentPath,
  publicTournamentStagePath,
  publicTournamentStages,
  renderTournamentDirectoryPage,
  renderTournamentEditionPage,
  renderTournamentPage,
  renderTournamentStagePage,
} from "./publicTournamentPages.js";

type SearchQueryParams = {
  gameId?: string;
  playerIds?: string | string[];
  minElo?: string;
  maxElo?: string;
  startedAfter?: string;
  startedBefore?: string;
  page?: string | string[];
  pageSize?: string | string[];
};

const defaultFrontendDistPath = resolve(BACKEND_ROOT, "../frontend/dist");

type BuildAppOptions = {
  corsAllowedOrigins?: string[];
  serveFrontend?: boolean;
  frontendDistPath?: string;
  frontendOrigin?: string;
};

const ONE_HOUR_CACHE_CONTROL = "public, max-age=3600";

function setOneHourCacheHeader(reply: FastifyReply) {
  reply.header("Cache-Control", ONE_HOUR_CACHE_CONTROL);
}

function requestOrigin(request: FastifyRequest) {
  const forwardedProto = request.headers["x-forwarded-proto"];
  const protocol =
    typeof forwardedProto === "string"
      ? forwardedProto.split(",")[0].trim()
      : request.protocol;
  const host = request.headers.host || "localhost";
  return `${protocol}://${host}`;
}

function escapeXml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&apos;",
      '"': "&quot;",
    };
    return entities[character];
  });
}

function renderSitemapXml(
  origin: string,
  navigation: Awaited<ReturnType<CatalogService["getTournamentNavigation"]>>,
) {
  const paths = ["/", "/about/", "/tournaments/"];
  for (const tournament of navigation.tournaments) {
    paths.push(publicTournamentPath(tournament));
    for (const edition of tournament.editions) {
      paths.push(publicTournamentEditionPath(tournament, edition));
      for (const stage of publicTournamentStages(edition)) {
        paths.push(publicTournamentStagePath(tournament, edition, stage));
      }
    }
  }

  const urls = paths
    .map((path) => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

function renderRobotsTxt(origin: string) {
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;
}

function setFrontendCacheHeaders(reply: FastifyReply, path: string) {
  if (path.endsWith("index.html")) {
    reply.header(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    return;
  }

  if (/[\\/]assets[\\/]/.test(path)) {
    reply.header("Cache-Control", "public, max-age=31536000, immutable");
    return;
  }

  reply.header("Cache-Control", "public, max-age=0, must-revalidate");
}

function shouldServeFrontend(options: BuildAppOptions) {
  if (options.serveFrontend !== undefined) return options.serveFrontend;
  if (process.env.SERVE_FRONTEND !== undefined) {
    return process.env.SERVE_FRONTEND === "true";
  }

  return false;
}

function corsAllowedOrigins(options: BuildAppOptions) {
  const configuredOrigins =
    options.corsAllowedOrigins ??
    (process.env.CORS_ALLOWED_ORIGINS || "").split(",");

  return configuredOrigins
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function optionalNumber(value: string | undefined) {
  if (!value) return undefined;

  const numberValue = Number(value);
  return Number.isNaN(numberValue) ? undefined : numberValue;
}

function toSearchQuery(query: SearchQueryParams): GameSearchQuery {
  return {
    gameId: query.gameId,
    playerIds:
      query.playerIds === undefined
        ? undefined
        : Array.isArray(query.playerIds)
          ? query.playerIds
          : [query.playerIds],
    minElo: optionalNumber(query.minElo),
    maxElo: optionalNumber(query.maxElo),
    startedAfter: query.startedAfter,
    startedBefore: query.startedBefore,
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;

export async function buildApp(
  catalogService: CatalogService,
  options: BuildAppOptions = {},
) {
  const app = Fastify({
    logger: false,
  });
  await app.register(fastifyCompress, {
    encodings: ["br", "gzip"],
    globalDecompression: false,
  });
  const allowedOrigins = corsAllowedOrigins(options);
  if (allowedOrigins.length > 0) {
    app.register(fastifyCors, {
      origin: allowedOrigins,
      methods: ["GET", "HEAD", "OPTIONS"],
    });
  }
  const serveFrontend = shouldServeFrontend(options);
  const sendPublicNotFound = (reply: FastifyReply) => {
    if (serveFrontend) return reply.code(404).sendFile("404.html");

    return reply
      .code(404)
      .type("text/html; charset=utf-8")
      .send(
        '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>Page not found | Carcassonne Lab</title></head><body><main><h1>Page not found</h1><p><a href="/tournaments/">Return to tournaments</a></p></main></body></html>',
      );
  };

  app.get("/api/health", async () => ({ status: "ok" }));

  app.get<{ Querystring: SearchQueryParams }>(
    "/api/games",
    async (request, reply) => {
      const query = toSearchQuery(request.query);
      for (const parameter of ["page", "pageSize"] as const) {
        const raw = request.query[parameter];
        if (raw === undefined) continue;

        const value =
          typeof raw === "string" && /^[0-9]+$/.test(raw)
            ? Number(raw)
            : Number.NaN;
        if (!Number.isSafeInteger(value) || value < 1) {
          return reply.code(400).send({
            error: `${parameter} must be a positive safe integer`,
          });
        }
        query[parameter] = value;
      }

      return catalogService.searchGames(query);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/api/games/:id",
    async (request, reply) => {
      const game = await catalogService.getGame(request.params.id);
      if (!game) {
        return reply.code(404).send({ error: "Game not found" });
      }

      return game;
    },
  );

  app.get<{ Querystring: { prefix?: string } }>(
    "/api/players",
    async (request) => {
      return catalogService.listPlayerSuggestions(request.query.prefix || "");
    },
  );

  app.get<{ Params: { editionId: string; tournamentStructureId: string } }>(
    "/api/editions/:editionId/structure/:tournamentStructureId/games",
    async (request, reply) => {
      setOneHourCacheHeader(reply);
      return catalogService.listEditionTournamentStructureGames(
        request.params.editionId,
        Number(request.params.tournamentStructureId),
      );
    },
  );

  if (serveFrontend) {
    app.get("/about", async (_request, reply) => {
      return reply.code(308).header("Location", "/about/").send();
    });
  }

  app.get("/robots.txt", async (request, reply) => {
    setOneHourCacheHeader(reply);
    return reply
      .type("text/plain; charset=utf-8")
      .send(renderRobotsTxt(requestOrigin(request)));
  });

  app.get("/sitemap.xml", async (request, reply) => {
    const navigation = await catalogService.getTournamentNavigation();
    setOneHourCacheHeader(reply);
    return reply
      .type("application/xml; charset=utf-8")
      .send(renderSitemapXml(requestOrigin(request), navigation));
  });

  app.get("/tournaments", async (_request, reply) => {
    return reply.code(308).header("Location", "/tournaments/").send();
  });

  app.get("/tournaments/", async (_request, reply) => {
    const navigation = await catalogService.getTournamentNavigation();
    setOneHourCacheHeader(reply);
    return reply
      .type("text/html; charset=utf-8")
      .send(renderTournamentDirectoryPage(navigation));
  });

  app.get<{ Params: { tournamentSlug: string } }>(
    "/tournaments/:tournamentSlug",
    async (request, reply) => {
      const navigation = await catalogService.getTournamentNavigation();
      const tournament = findPublicTournament(
        navigation,
        request.params.tournamentSlug,
      );
      if (!tournament) return sendPublicNotFound(reply);

      return reply
        .code(308)
        .header("Location", publicTournamentPath(tournament))
        .send();
    },
  );

  app.get<{ Params: { tournamentSlug: string } }>(
    "/tournaments/:tournamentSlug/",
    async (request, reply) => {
      const navigation = await catalogService.getTournamentNavigation();
      const tournament = findPublicTournament(
        navigation,
        request.params.tournamentSlug,
      );
      if (!tournament) return sendPublicNotFound(reply);

      setOneHourCacheHeader(reply);
      return reply
        .type("text/html; charset=utf-8")
        .send(renderTournamentPage(tournament));
    },
  );

  app.get<{
    Params: { tournamentSlug: string; editionSlug: string };
  }>("/tournaments/:tournamentSlug/:editionSlug", async (request, reply) => {
    const navigation = await catalogService.getTournamentNavigation();
    const tournament = findPublicTournament(
      navigation,
      request.params.tournamentSlug,
    );
    if (!tournament) return sendPublicNotFound(reply);

    const edition = findPublicTournamentEdition(
      tournament,
      request.params.editionSlug,
    );
    if (!edition) return sendPublicNotFound(reply);

    return reply
      .code(308)
      .header("Location", publicTournamentEditionPath(tournament, edition))
      .send();
  });

  app.get<{
    Params: { tournamentSlug: string; editionSlug: string };
  }>("/tournaments/:tournamentSlug/:editionSlug/", async (request, reply) => {
    const navigation = await catalogService.getTournamentNavigation();
    const tournament = findPublicTournament(
      navigation,
      request.params.tournamentSlug,
    );
    if (!tournament) return sendPublicNotFound(reply);

    const edition = findPublicTournamentEdition(
      tournament,
      request.params.editionSlug,
    );
    if (!edition) return sendPublicNotFound(reply);

    setOneHourCacheHeader(reply);
    return reply
      .type("text/html; charset=utf-8")
      .send(renderTournamentEditionPage(tournament, edition));
  });

  app.get<{
    Params: {
      tournamentSlug: string;
      editionSlug: string;
      stageSlug: string;
    };
  }>(
    "/tournaments/:tournamentSlug/:editionSlug/:stageSlug",
    async (request, reply) => {
      const navigation = await catalogService.getTournamentNavigation();
      const tournament = findPublicTournament(
        navigation,
        request.params.tournamentSlug,
      );
      if (!tournament) return sendPublicNotFound(reply);

      const edition = findPublicTournamentEdition(
        tournament,
        request.params.editionSlug,
      );
      if (!edition) return sendPublicNotFound(reply);

      const stage = findPublicTournamentStage(
        edition,
        request.params.stageSlug,
      );
      if (!stage) return sendPublicNotFound(reply);

      return reply
        .code(308)
        .header(
          "Location",
          publicTournamentStagePath(tournament, edition, stage),
        )
        .send();
    },
  );

  app.get<{
    Params: {
      tournamentSlug: string;
      editionSlug: string;
      stageSlug: string;
    };
  }>(
    "/tournaments/:tournamentSlug/:editionSlug/:stageSlug/",
    async (request, reply) => {
      const navigation = await catalogService.getTournamentNavigation();
      const tournament = findPublicTournament(
        navigation,
        request.params.tournamentSlug,
      );
      if (!tournament) return sendPublicNotFound(reply);

      const edition = findPublicTournamentEdition(
        tournament,
        request.params.editionSlug,
      );
      if (!edition) return sendPublicNotFound(reply);

      const stage = findPublicTournamentStage(
        edition,
        request.params.stageSlug,
      );
      if (!stage) return sendPublicNotFound(reply);

      const canonicalPath = publicTournamentStagePath(
        tournament,
        edition,
        stage,
      );
      if (request.url !== canonicalPath) {
        return reply.code(308).header("Location", canonicalPath).send();
      }

      const games = await catalogService.listEditionTournamentStructureGames(
        edition.id,
        stage.node.id,
      );
      setOneHourCacheHeader(reply);
      return reply
        .type("text/html; charset=utf-8")
        .send(renderTournamentStagePage(tournament, edition, stage, games));
    },
  );

  if (serveFrontend) {
    app.register(fastifyStatic, {
      root: options.frontendDistPath || defaultFrontendDistPath,
      // Vite fingerprints files under /assets, while index.html points to the
      // fingerprints for the current deployment. Never let a browser retain an
      // old index, but cache fingerprinted files indefinitely.
      cacheControl: false,
      setHeaders: setFrontendCacheHeaders,
    });

    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith("/api/")) {
        return reply.code(404).send({ error: "Not found" });
      }

      return reply.code(404).sendFile("404.html");
    });
  }

  return app;
}
