import type {
  CatalogGameSummary,
  TournamentNavigation,
  TournamentNavigationEdition,
  TournamentNavigationTournament,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";

type PublicTournamentPage = {
  body: string;
  canonicalPath: string;
  description: string;
  structuredData?: unknown;
  title: string;
};

export type StageEntry = {
  node: TournamentStructureNode;
  pathNames: string[];
};

const PUBLIC_SITE_ORIGIN = "https://www.carcassonnelab.com";
const PUBLIC_SOCIAL_IMAGE_URL = `${PUBLIC_SITE_ORIGIN}/images/carcassonne-lab-preview-v2.jpg`;

const dateFormatter = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});
const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

export function publicTournamentSlug(name: string) {
  return (
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "tournament"
  );
}

export function publicTournamentPath(
  tournament: TournamentNavigationTournament,
) {
  return `/tournaments/${publicTournamentSlug(tournament.name)}/`;
}

export function publicTournamentEditionPath(
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
) {
  return `${publicTournamentPath(tournament)}${publicTournamentSlug(edition.name)}/`;
}

export function publicTournamentStagePath(
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
  stage: StageEntry,
) {
  const stageSlug = publicTournamentSlug(stage.pathNames.join(" "));
  return `${publicTournamentEditionPath(tournament, edition)}${stageSlug}-${stage.node.id}/`;
}

export function findPublicTournament(
  navigation: TournamentNavigation,
  slug: string,
) {
  return navigation.tournaments.find(
    (tournament) => publicTournamentSlug(tournament.name) === slug,
  );
}

export function findPublicTournamentEdition(
  tournament: TournamentNavigationTournament,
  slug: string,
) {
  return tournament.editions.find(
    (edition) => publicTournamentSlug(edition.name) === slug,
  );
}

export function publicTournamentStages(
  edition: TournamentNavigationEdition,
): StageEntry[] {
  const entries: StageEntry[] = [];

  const visit = (nodes: TournamentStructureNode[], parents: string[]) => {
    for (const node of nodes) {
      const isGenericRoot =
        parents.length === 0 &&
        node.gameCount === 0 &&
        node.name.trim().toLowerCase() === "root";
      if (isGenericRoot) {
        visit(node.children, parents);
        continue;
      }

      const pathNames = [...parents, node.name];
      if (node.gameCount > 0) entries.push({ node, pathNames });
      visit(node.children, pathNames);
    }
  };

  visit(edition.structure, []);
  return entries;
}

export function findPublicTournamentStage(
  edition: TournamentNavigationEdition,
  slug: string,
) {
  const idMatch = slug.match(/-(\d+)$/);
  if (!idMatch) return undefined;

  const nodeId = Number(idMatch[1]);
  return publicTournamentStages(edition).find(
    (stage) => stage.node.id === nodeId,
  );
}

export function renderTournamentDirectoryPage(
  navigation: TournamentNavigation,
) {
  const cards = navigation.tournaments
    .map((tournament) => {
      const editionCount = tournament.editions.length;
      const gameCount = tournament.editions.reduce(
        (total, edition) => total + editionGameCount(edition),
        0,
      );

      return `
        <article class="public-card tournament-card">
          ${renderTournamentIcon(tournament)}
          <div>
            <p class="public-card-eyebrow">Competition archive</p>
            <h2><a href="${publicTournamentPath(tournament)}">${escapeHtml(tournament.name)}</a></h2>
            <p>${formatCount(editionCount, "edition")} · ${formatCount(gameCount, "game")}</p>
          </div>
          <a class="card-link" href="${publicTournamentPath(tournament)}" aria-label="Browse ${escapeAttribute(tournament.name)} editions">Browse archive <span aria-hidden="true">→</span></a>
        </article>`;
    })
    .join("");

  return renderPublicTournamentPage({
    title: "Carcassonne Tournament Replays and Results | Carcassonne Lab",
    description:
      "Browse Carcassonne tournament editions, match results, player scores, and interactive game replays.",
    canonicalPath: "/tournaments/",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Carcassonne tournament replays and results",
      description:
        "Browse Carcassonne tournament editions, match results, player scores, and interactive game replays.",
      url: "/tournaments/",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: navigation.tournaments.map((tournament, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: tournament.name,
          url: publicTournamentPath(tournament),
        })),
      },
    },
    body: `
      ${renderBreadcrumbs([{ label: "Tournaments" }])}
      <header class="public-hero compact-hero">
        <p class="public-eyebrow">Competition archive</p>
        <h1>Carcassonne tournament replays and results</h1>
        <p>Explore published editions, stages, player scores, and interactive replays from competitive Carcassonne events.</p>
      </header>
      <section class="public-section" aria-labelledby="tournament-list-title">
        <div class="section-title-row">
          <div>
            <p class="public-eyebrow">Available events</p>
            <h2 id="tournament-list-title">Tournament archives</h2>
          </div>
          <span>${formatCount(navigation.tournaments.length, "competition")}</span>
        </div>
        <div class="public-card-grid">${cards}</div>
      </section>`,
  });
}

export function renderTournamentPage(
  tournament: TournamentNavigationTournament,
) {
  const editions = tournament.editions
    .map(
      (edition, index) => `
        <article class="public-card edition-card">
          <div>
            <p class="public-card-eyebrow">${index === 0 ? "Latest edition" : "Edition"}</p>
            <h2><a href="${publicTournamentEditionPath(tournament, edition)}">${escapeHtml(edition.name)}</a></h2>
            <p>${formatDateRange(edition.startDate, edition.finishDate)}</p>
            <p>${formatCount(editionStageCount(edition), "stage")} · ${formatCount(editionGameCount(edition), "game")}</p>
          </div>
          <a class="card-link" href="${publicTournamentEditionPath(tournament, edition)}">View edition <span aria-hidden="true">→</span></a>
        </article>`,
    )
    .join("");

  return renderPublicTournamentPage({
    title: `${tournament.name} Replays and Results | Carcassonne Lab`,
    description: `Browse ${tournament.name} editions, match results, player scores, and interactive Carcassonne replays.`,
    canonicalPath: publicTournamentPath(tournament),
    structuredData: {
      "@context": "https://schema.org",
      "@type": "EventSeries",
      name: tournament.name,
      description: `Browse ${tournament.name} editions, match results, player scores, and interactive Carcassonne replays.`,
      url: publicTournamentPath(tournament),
      ...(safeExternalUrl(tournament.url)
        ? { sameAs: safeExternalUrl(tournament.url) }
        : {}),
      subEvent: tournament.editions.map((edition) => ({
        "@type": "Event",
        name: `${tournament.name} ${edition.name}`,
        startDate: edition.startDate,
        endDate: edition.finishDate,
        url: publicTournamentEditionPath(tournament, edition),
      })),
    },
    body: `
      ${renderBreadcrumbs([
        { href: "/tournaments/", label: "Tournaments" },
        { label: tournament.name },
      ])}
      <header class="public-hero tournament-hero">
        ${renderTournamentIcon(tournament, "hero-tournament-icon")}
        <div>
          <p class="public-eyebrow">Tournament archive</p>
          <h1>${escapeHtml(tournament.name)}</h1>
          <p>Select an edition to explore its stages, results, and available interactive game replays.</p>
          ${renderExternalLink(tournament.url, "Official tournament website")}
        </div>
      </header>
      <section class="public-section" aria-labelledby="edition-list-title">
        <div class="section-title-row">
          <div>
            <p class="public-eyebrow">Published seasons</p>
            <h2 id="edition-list-title">Editions</h2>
          </div>
          <span>${formatCount(tournament.editions.length, "edition")}</span>
        </div>
        <div class="public-card-grid edition-grid">${editions}</div>
      </section>`,
  });
}

export function renderTournamentEditionPage(
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
) {
  const stages = publicTournamentStages(edition);

  return renderPublicTournamentPage({
    title: `${tournament.name} ${edition.name} Results and Replays | Carcassonne Lab`,
    description: `Browse ${tournament.name} ${edition.name} stages, match results, scores, and interactive Carcassonne replays.`,
    canonicalPath: publicTournamentEditionPath(tournament, edition),
    structuredData: {
      "@context": "https://schema.org",
      "@type": "Event",
      name: `${tournament.name} ${edition.name}`,
      description: `Browse ${tournament.name} ${edition.name} stages, match results, scores, and interactive Carcassonne replays.`,
      startDate: edition.startDate,
      endDate: edition.finishDate,
      url: publicTournamentEditionPath(tournament, edition),
      superEvent: {
        "@type": "EventSeries",
        name: tournament.name,
        url: publicTournamentPath(tournament),
      },
    },
    body: `
      ${renderBreadcrumbs([
        { href: "/tournaments/", label: "Tournaments" },
        { href: publicTournamentPath(tournament), label: tournament.name },
        { label: edition.name },
      ])}
      <header class="public-hero tournament-hero">
        ${renderTournamentIcon(tournament, "hero-tournament-icon")}
        <div>
          <p class="public-eyebrow">${escapeHtml(tournament.name)}</p>
          <h1>${escapeHtml(edition.name)}</h1>
          <p>${formatDateRange(edition.startDate, edition.finishDate)} · ${formatCount(stages.length, "stage")} · ${formatCount(editionGameCount(edition), "game")}</p>
          ${renderExternalLink(tournament.url, "Official tournament website")}
        </div>
      </header>
      <section class="public-section" aria-labelledby="stage-list-title">
        <div class="section-title-row">
          <div>
            <p class="public-eyebrow">Competition structure</p>
            <h2 id="stage-list-title">Stages and results</h2>
          </div>
          <span>${formatCount(stages.length, "stage")}</span>
        </div>
        ${renderEditionStructure(tournament, edition)}
      </section>`,
  });
}

export function renderTournamentStagePage(
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
  stage: StageEntry,
  games: CatalogGameSummary[],
) {
  const stageName = stage.pathNames.join(" · ");
  const gamesMarkup = games.length
    ? games.map(renderGameResult).join("")
    : `<div class="public-empty-state"><h2>No published games</h2><p>This stage does not have any visible match results yet.</p></div>`;

  return renderPublicTournamentPage({
    title: `${stageName} – ${tournament.name} ${edition.name} | Carcassonne Lab`,
    description: `View match results, player scores, and interactive Carcassonne replays for ${stageName} in ${tournament.name} ${edition.name}.`,
    canonicalPath: publicTournamentStagePath(tournament, edition, stage),
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: stageName,
      description: `View match results, player scores, and interactive Carcassonne replays for ${stageName} in ${tournament.name} ${edition.name}.`,
      url: publicTournamentStagePath(tournament, edition, stage),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: games.length,
        itemListElement: games.map((game, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: `Carcassonne match ${game.id}`,
          url: `/#/catalog/${encodeURIComponent(game.id)}`,
        })),
      },
    },
    body: `
      ${renderBreadcrumbs([
        { href: "/tournaments/", label: "Tournaments" },
        { href: publicTournamentPath(tournament), label: tournament.name },
        {
          href: publicTournamentEditionPath(tournament, edition),
          label: edition.name,
        },
        { label: stageName },
      ])}
      <header class="public-hero compact-hero stage-hero">
        <p class="public-eyebrow">${escapeHtml(tournament.name)} · ${escapeHtml(edition.name)}</p>
        <h1>${escapeHtml(stageName)}</h1>
        <p>${formatCount(games.length, "game")} with published scores and interactive replays.</p>
      </header>
      <section class="public-section" aria-labelledby="result-list-title">
        <div class="section-title-row">
          <div>
            <p class="public-eyebrow">Match archive</p>
            <h2 id="result-list-title">Results</h2>
          </div>
          <span>${formatCount(games.length, "game")}</span>
        </div>
        <div class="result-list">${gamesMarkup}</div>
      </section>`,
  });
}

function renderPublicTournamentPage(page: PublicTournamentPage) {
  const canonicalUrl = `${PUBLIC_SITE_ORIGIN}${page.canonicalPath}`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="description" content="${escapeAttribute(page.description)}" />
    <meta name="theme-color" content="#f4f4ee" />
    <link rel="canonical" href="${escapeAttribute(canonicalUrl)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Carcassonne Lab" />
    <meta property="og:title" content="${escapeAttribute(page.title)}" />
    <meta property="og:description" content="${escapeAttribute(page.description)}" />
    <meta property="og:url" content="${escapeAttribute(canonicalUrl)}" />
    <meta property="og:image" content="${PUBLIC_SOCIAL_IMAGE_URL}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:alt" content="Carcassonne Lab logo beside an analyzed landscape tile layout" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttribute(page.title)}" />
    <meta name="twitter:description" content="${escapeAttribute(page.description)}" />
    <meta name="twitter:image" content="${PUBLIC_SOCIAL_IMAGE_URL}" />
    <meta name="twitter:image:alt" content="Carcassonne Lab logo beside an analyzed landscape tile layout" />
    <link rel="icon" type="image/png" href="/icons/favicon-32.png" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <link rel="stylesheet" href="/public-pages.css" />
    <title>${escapeHtml(page.title)}</title>
    ${page.structuredData ? renderStructuredData(page.structuredData) : ""}
  </head>
  <body>
    <header class="public-site-header">
      <a class="public-brand" href="/" aria-label="Open Carcassonne Lab">
        <img src="/icons/icon-192.png" alt="" width="42" height="42" />
        <span><strong>Carcassonne</strong> Lab</span>
      </a>
      <nav aria-label="Main navigation">
        <a href="/">Lab</a>
        <a href="/about/">About</a>
        <a aria-current="page" href="/tournaments/">Tournaments</a>
      </nav>
    </header>
    <main class="public-main">${page.body}</main>
    <footer class="public-site-footer">
      <span>An independent fan project. Not affiliated with or endorsed by Hans im Glück, its publishers, or Board Game Arena.</span>
      <a href="/">Open the lab</a>
    </footer>
  </body>
</html>`;
}

function renderBreadcrumbs(crumbs: { href?: string; label: string }[]) {
  return `<nav class="public-breadcrumbs" aria-label="Breadcrumb">
    <ol>
      <li><a href="/">Lab</a></li>
      ${crumbs
        .map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1;
          const content = crumb.href
            ? `<a href="${escapeAttribute(crumb.href)}">${escapeHtml(crumb.label)}</a>`
            : `<span${isCurrent ? ' aria-current="page"' : ""}>${escapeHtml(crumb.label)}</span>`;
          return `<li>${content}</li>`;
        })
        .join("")}
    </ol>
  </nav>`;
}

function renderTournamentIcon(
  tournament: TournamentNavigationTournament,
  className = "tournament-icon",
) {
  const icon = safeIconName(tournament.icon);
  if (!icon) {
    return `<span class="${className} fallback-icon" aria-hidden="true">♜</span>`;
  }

  return `<span class="${className}" data-icon="${escapeAttribute(icon)}"><img src="/tournament-icons/${encodeURIComponent(icon)}" alt="" /></span>`;
}

function renderEditionStructure(
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
) {
  if (!edition.structure.length) {
    return `<div class="public-empty-state"><h3>No stages published</h3><p>This edition does not have a published competition structure yet.</p></div>`;
  }

  const renderNodes = (
    nodes: TournamentStructureNode[],
    parents: string[],
    depth: number,
  ): string =>
    nodes
      .map((node) => {
        const pathNames = [...parents, node.name];
        const isGenericRoot =
          depth === 0 &&
          node.gameCount === 0 &&
          node.name.trim().toLowerCase() === "root";
        if (isGenericRoot) {
          return renderNodes(node.children, parents, depth);
        }

        const ownStage =
          node.gameCount > 0
            ? `<a class="stage-row" href="${publicTournamentStagePath(tournament, edition, { node, pathNames })}">
              <span><strong>${escapeHtml(node.name)}</strong><small>View match results</small></span>
              <span>${formatCount(node.gameCount, "game")} <b aria-hidden="true">→</b></span>
            </a>`
            : `<div class="stage-group-heading"><strong>${escapeHtml(node.name)}</strong><span>${formatCount(descendantGameCount(node), "game")}</span></div>`;
        const children = node.children.length
          ? `<div class="stage-children">${renderNodes(node.children, pathNames, depth + 1)}</div>`
          : "";
        return `<div class="stage-node depth-${Math.min(depth, 3)}">${ownStage}${children}</div>`;
      })
      .join("");

  return `<div class="stage-tree">${renderNodes(edition.structure, [], 0)}</div>`;
}

function renderGameResult(game: CatalogGameSummary) {
  const replayPath = `/#/catalog/${encodeURIComponent(game.id)}`;
  const players = game.players
    .map((player) => {
      const won = player.rank === 1;
      const score = player.score === null ? "—" : String(player.score);
      const elo = player.elo === null ? "" : `<small>Elo ${player.elo}</small>`;
      return `<div class="result-player${won ? " winner" : ""}">
        <span><strong>${escapeHtml(player.name)}</strong>${elo}</span>
        <b>${escapeHtml(score)}</b>
      </div>`;
    })
    .join("");
  const sourceLink = renderExternalLink(game.url, "Official match page");

  return `<article class="result-card">
    <header>
      <span>${formatDateTime(game.startTimestamp)}</span>
      <span>Game #${escapeHtml(game.id)}${formatDuration(game.startTimestamp, game.endTimestamp)}</span>
    </header>
    <div class="result-players">${players || "<p>Player information is unavailable.</p>"}</div>
    <footer>
      ${sourceLink}
      <a class="replay-link" href="${replayPath}">Open interactive replay <span aria-hidden="true">▶</span></a>
    </footer>
  </article>`;
}

function renderExternalLink(url: string | null, label: string) {
  const safeUrl = safeExternalUrl(url);
  if (!safeUrl) return "";
  return `<a class="external-link" href="${escapeAttribute(safeUrl)}" rel="noreferrer" target="_blank">${escapeHtml(label)} <span aria-hidden="true">↗</span></a>`;
}

function editionGameCount(edition: TournamentNavigationEdition) {
  return edition.structure.reduce(
    (total, node) => total + descendantGameCount(node),
    0,
  );
}

function editionStageCount(edition: TournamentNavigationEdition) {
  return publicTournamentStages(edition).length;
}

function descendantGameCount(node: TournamentStructureNode): number {
  return (
    node.gameCount +
    node.children.reduce(
      (total, child) => total + descendantGameCount(child),
      0,
    )
  );
}

function formatDateRange(startDate: string, finishDate: string) {
  const start = formatDate(startDate);
  const finish = formatDate(finishDate);
  return start === finish ? start : `${start} – ${finish}`;
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? escapeHtml(value)
    : dateFormatter.format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? escapeHtml(value)
    : dateTimeFormatter.format(date);
}

function formatDuration(startValue: string, endValue: string | null) {
  if (!endValue) return "";
  const durationMs =
    new Date(endValue).getTime() - new Date(startValue).getTime();
  if (!Number.isFinite(durationMs) || durationMs < 0) return "";
  const minutes = Math.max(1, Math.round(durationMs / 60_000));
  return ` · ${minutes} min`;
}

function formatCount(count: number, singular: string) {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function safeIconName(value: string | null) {
  if (!value || !/^[a-zA-Z0-9_.-]+\.(?:png|webp)$/.test(value)) return null;
  return value;
}

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function renderStructuredData(value: unknown) {
  const json = JSON.stringify(value).replace(/</g, "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

function escapeHtml(value: string | number) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

const escapeAttribute = escapeHtml;
