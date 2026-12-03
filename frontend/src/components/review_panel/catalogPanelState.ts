import type {
  CatalogGameSummary,
  CatalogPlayerSuggestion,
  Tournament,
  TournamentEdition,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";

export type LoadState = "idle" | "loading" | "success" | "error";
export type CatalogView = "search" | "tournaments" | "bga";

export const ELO_MIN = 0;
export const ELO_MAX = 800;
export const ELO_STEP = 25;
export const SEARCH_PAGE_SIZE = 25;
const CATALOG_PANEL_STORAGE_KEY = "catalog-panel-state-v2";

export const emptySearch = {
  gameId: "",
  players: [] as CatalogPlayerSuggestion[],
  minElo: ELO_MIN,
  maxElo: ELO_MAX,
  startedAfter: "",
  startedBefore: "",
};

export type GameSearchState = {
  query: typeof emptySearch;
  submittedQuery: typeof emptySearch;
  games: CatalogGameSummary[];
  total: number;
  page: number;
  pageSize: number;
  status: LoadState;
  error: string;
};

export type TournamentBrowseState = {
  tournaments: Tournament[];
  editions: TournamentEdition[];
  tournamentStructure: TournamentStructureNode[];
  games: CatalogGameSummary[];
  selectedTournament: Tournament | null;
  selectedEdition: TournamentEdition | null;
  selectedStructure: TournamentStructureNode | null;
  status: LoadState;
  error: string;
};

export type CatalogPanelState = {
  gameSearch: GameSearchState;
  tournamentBrowse: TournamentBrowseState;
};

export function createCatalogPanelState(): CatalogPanelState {
  return {
    gameSearch: {
      query: { ...emptySearch },
      submittedQuery: { ...emptySearch },
      games: [],
      total: 0,
      page: 1,
      pageSize: SEARCH_PAGE_SIZE,
      status: "idle",
      error: "",
    },
    tournamentBrowse: {
      tournaments: [],
      editions: [],
      tournamentStructure: [],
      games: [],
      selectedTournament: null,
      selectedEdition: null,
      selectedStructure: null,
      status: "idle",
      error: "",
    },
  };
}

type CatalogPanelStorage = Pick<Storage, "getItem" | "setItem">;

export function loadCatalogPanelState(
  storage: CatalogPanelStorage | null = getSessionStorage(),
): CatalogPanelState {
  const initialState = createCatalogPanelState();
  if (!storage) return initialState;

  try {
    const serialized = storage.getItem(CATALOG_PANEL_STORAGE_KEY);
    if (!serialized) return initialState;

    const stored = JSON.parse(serialized) as {
      gameSearch?: Partial<GameSearchState>;
      version?: number;
    };
    if (stored.version !== 2 || !stored.gameSearch) return initialState;

    const gameSearch = stored.gameSearch;
    const query = readStoredSearch(gameSearch.query);
    const submittedQuery = readStoredSearch(gameSearch.submittedQuery);
    if (!query || !submittedQuery || !Array.isArray(gameSearch.games)) {
      return initialState;
    }

    return {
      ...initialState,
      gameSearch: {
        query,
        submittedQuery,
        games: gameSearch.games,
        total: readNonNegativeNumber(gameSearch.total, 0),
        page: readPositiveNumber(gameSearch.page, 1),
        pageSize: readPositiveNumber(gameSearch.pageSize, SEARCH_PAGE_SIZE),
        status: readStoredStatus(gameSearch.status),
        error: typeof gameSearch.error === "string" ? gameSearch.error : "",
      },
    };
  } catch {
    return initialState;
  }
}

export function saveCatalogPanelState(
  state: CatalogPanelState,
  storage: CatalogPanelStorage | null = getSessionStorage(),
) {
  if (!storage) return;

  try {
    storage.setItem(
      CATALOG_PANEL_STORAGE_KEY,
      JSON.stringify({ version: 2, gameSearch: state.gameSearch }),
    );
  } catch {
    // Catalog history is a convenience; storage may be unavailable or full.
  }
}

function getSessionStorage(): Storage | null {
  try {
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}

function readStoredSearch(value: unknown): typeof emptySearch | null {
  if (!value || typeof value !== "object") return null;

  const search = value as Partial<typeof emptySearch>;
  if (
    typeof search.gameId !== "string" ||
    !isStoredPlayers(search.players) ||
    typeof search.minElo !== "number" ||
    typeof search.maxElo !== "number" ||
    typeof search.startedAfter !== "string" ||
    typeof search.startedBefore !== "string"
  ) {
    return null;
  }

  return {
    gameId: search.gameId,
    players: search.players,
    minElo: search.minElo,
    maxElo: search.maxElo,
    startedAfter: search.startedAfter,
    startedBefore: search.startedBefore,
  };
}

function isStoredPlayers(value: unknown): value is CatalogPlayerSuggestion[] {
  return (
    Array.isArray(value) &&
    value.every(
      (player) =>
        player !== null &&
        typeof player === "object" &&
        typeof (player as CatalogPlayerSuggestion).id === "string" &&
        typeof (player as CatalogPlayerSuggestion).name === "string",
    )
  );
}

function readStoredStatus(status: unknown): LoadState {
  if (status === "success" || status === "error") return status;
  return "idle";
}

function readNonNegativeNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

function readPositiveNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}
