import {
  CatalogGame,
  CatalogGameSummary,
  CatalogPlayerSuggestion,
  GameSearchQuery,
  GameSearchResponse,
  TournamentNavigation,
} from "@carcassonne-lab/shared";
import { enrichGamesWithTournamentNavigation } from "./tournamentGameContext";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
const TOURNAMENT_NAVIGATION_URL = new URL(
  "../../generated/tournament-navigation.json",
  import.meta.url,
).href;
let tournamentNavigationRequest: Promise<TournamentNavigation> | undefined;

function cleanQueryValue(value: string | number | undefined) {
  if (value === undefined || value === "") return undefined;
  return String(value);
}

function toQueryString(
  params: Record<string, string | number | string[] | undefined>,
) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => searchParams.append(key, item));
      continue;
    }
    const cleanValue = cleanQueryValue(value);
    if (cleanValue !== undefined) searchParams.set(key, cleanValue);
  }

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = init ? await fetch(url, init) : await fetch(url);

  if (!response.ok) {
    throw new Error(`Catalog request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

function requestJson<T>(path: string, init?: RequestInit) {
  return fetchJson<T>(`${API_BASE_URL}${path}`, init);
}

export async function searchGames(query: GameSearchQuery) {
  const [response, navigation] = await Promise.all([
    requestJson<GameSearchResponse>(
      `/games${toQueryString({
        gameId: query.gameId,
        playerIds: query.playerIds,
        minElo: query.minElo,
        maxElo: query.maxElo,
        startedAfter: query.startedAfter,
        startedBefore: query.startedBefore,
        page: query.page,
        pageSize: query.pageSize,
      })}`,
    ),
    getTournamentNavigation(),
  ]);

  return {
    ...response,
    games: enrichGamesWithTournamentNavigation(response.games, navigation),
  };
}

export function getGame(id: string) {
  return requestJson<CatalogGame>(`/games/${encodeURIComponent(id)}`);
}

export function listPlayerSuggestions(prefix: string, signal?: AbortSignal) {
  return requestJson<CatalogPlayerSuggestion[]>(
    `/players${toQueryString({ prefix })}`,
    signal ? { signal } : undefined,
  );
}

export function getTournamentNavigation() {
  tournamentNavigationRequest ??= fetchJson<TournamentNavigation>(
    TOURNAMENT_NAVIGATION_URL,
  ).catch((error) => {
    tournamentNavigationRequest = undefined;
    throw error;
  });

  return tournamentNavigationRequest;
}

export function listEditionTournamentStructureGames(
  editionId: string,
  tournamentStructureId: number,
) {
  return requestJson<CatalogGameSummary[]>(
    `/editions/${encodeURIComponent(editionId)}/structure/${encodeURIComponent(
      tournamentStructureId,
    )}/games`,
  );
}
