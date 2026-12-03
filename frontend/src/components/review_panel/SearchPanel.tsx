import { createBgaBookmarkletUrl } from "../../importers/bgaBookmarklet";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, Dispatch, FormEvent, SetStateAction } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import {
  Combobox,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/react";
import {
  getTournamentNavigation,
  listEditionTournamentStructureGames,
  searchGames,
} from "../../api/catalogApi";
import { getCatalogGameResolverPath } from "../../api/catalogGamePath";
import {
  catalogGameWinnerIndexes,
  catalogPlayerIdentity,
  groupCatalogGamesByDuel,
  summarizeCatalogGameDuel,
} from "./catalogGameGroups";
import type { CatalogGameDuelGroup } from "./catalogGameGroups";
import {
  findTournamentStructureNavigationPath,
  findTournamentStructureNode,
  flattenTournamentStructureNavigation,
  tournamentStructureBreadcrumbs,
  tournamentStructureTitle,
} from "./tournamentStructureNavigation";
import {
  getTournamentBrowseSearch,
  readTournamentBrowseLocation,
  type TournamentBrowseLocation,
} from "./tournamentBrowseUrl";
import { tournamentIconPath } from "./tournamentIconPath";
import { loadPlayerSuggestionsDebounced } from "./playerSuggestions";
import {
  CatalogGameSummary,
  CatalogPlayerSuggestion,
  GameSearchQuery,
  Tournament,
  TournamentEdition,
  TournamentNavigationEdition,
  TournamentNavigationTournament,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";
import {
  ELO_MAX,
  ELO_MIN,
  ELO_STEP,
  emptySearch,
  SEARCH_PAGE_SIZE,
  type CatalogPanelState,
  type CatalogView,
  type GameSearchState,
  type LoadState,
  type TournamentBrowseState,
} from "./catalogPanelState";
import { reviewGameKeyFromPath } from "../../state/reviewWorkspaceModel";
import "./GameCatalog.css";

function SearchPanel({
  catalogState,
  onClose,
  setCatalogState,
  view,
}: {
  catalogState: CatalogPanelState;
  onClose: () => void;
  setCatalogState: Dispatch<SetStateAction<CatalogPanelState>>;
  view: CatalogView;
}) {
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  const bookmarklet =
    view === "bga" ? createBgaBookmarkletUrl(getCurrentAppUrl()) : "";
  const attachBookmarklet = useCallback(
    (link: HTMLAnchorElement | null) => {
      if (link) link.setAttribute("href", bookmarklet);
    },
    [bookmarklet],
  );
  const setGameSearchState: Dispatch<SetStateAction<GameSearchState>> =
    useCallback(
      (update) =>
        setCatalogState((current) => ({
          ...current,
          gameSearch:
            typeof update === "function" ? update(current.gameSearch) : update,
        })),
      [setCatalogState],
    );
  const setTournamentBrowseState: Dispatch<
    SetStateAction<TournamentBrowseState>
  > = useCallback(
    (update) =>
      setCatalogState((current) => ({
        ...current,
        tournamentBrowse:
          typeof update === "function"
            ? update(current.tournamentBrowse)
            : update,
      })),
    [setCatalogState],
  );
  const title =
    view === "search"
      ? "Search games"
      : view === "tournaments"
        ? "Tournaments"
        : "Review a BGA game";
  const eyebrow =
    view === "search"
      ? "Game archive"
      : view === "bga"
        ? "Board Game Arena"
        : null;

  useEffect(() => {
    const oldPath = previousPath.current;
    previousPath.current = location.pathname;
    const isLineSwitch = (
      location.state as { reviewLineSwitch?: boolean } | null
    )?.reviewLineSwitch;
    if (
      oldPath !== location.pathname &&
      !isLineSwitch &&
      reviewGameKeyFromPath(oldPath) !==
        reviewGameKeyFromPath(location.pathname)
    )
      onClose();
  }, [location.pathname, location.state, onClose]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <section
      data-game-escape-blocked
      aria-labelledby={`catalog-${view}-title`}
      className="catalog-view"
    >
      <div className="catalog-header">
        <div>
          {eyebrow && <span className="catalog-eyebrow">{eyebrow}</span>}
          <h1 id={`catalog-${view}-title`}>{title}</h1>
        </div>
      </div>
      <div className="catalog-panel">
        {view === "search" ? (
          <GameSearchView
            setState={setGameSearchState}
            state={catalogState.gameSearch}
          />
        ) : view === "tournaments" ? (
          <TournamentBrowseView
            setState={setTournamentBrowseState}
            state={catalogState.tournamentBrowse}
          />
        ) : (
          <BgaReviewSetup
            bookmarklet={bookmarklet}
            bookmarkletRef={attachBookmarklet}
          />
        )}
      </div>
    </section>
  );
}

function BgaReviewSetup({
  bookmarklet,
  bookmarkletRef,
}: {
  bookmarklet: string;
  bookmarkletRef: React.RefCallback<HTMLAnchorElement>;
}) {
  return (
    <div className="bga-review-setup">
      <p className="bga-review-intro">
        Bring a completed Carcassonne game from Board Game Arena into
        Carcassonne Lab to explore the board and review each move.
      </p>
      <section
        className="bga-review-extension"
        aria-labelledby="bga-extension-title"
      >
        <h2 id="bga-extension-title">Install the browser extension</h2>
        <p>
          The extension adds a <strong>Review in Lab</strong> button to BGA’s
          game history, finished tables, and replay pages.
        </p>
        <div className="bga-review-install-actions">
          <a
            className="bga-review-install bga-review-install-chrome"
            href="https://chromewebstore.google.com/detail/carcassonne-lab-%E2%80%94-bga-rev/dljlcaimhjhompdbkmimbiilaohflkfc"
            rel="noreferrer"
            target="_blank"
          >
            {/* Browser silhouettes from Simple Icons (CC0). */}
            <svg
              className="bga-review-browser-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M12 0C8.21 0 4.831 1.757 2.632 4.501l3.953 6.848A5.454 5.454 0 0 1 12 6.545h10.691A12 12 0 0 0 12 0zM1.931 5.47A11.943 11.943 0 0 0 0 12c0 6.012 4.42 10.991 10.189 11.864l3.953-6.847a5.45 5.45 0 0 1-6.865-2.29zm13.342 2.166a5.446 5.446 0 0 1 1.45 7.09l.002.001h-.002l-5.344 9.257c.206.01.413.016.621.016 6.627 0 12-5.373 12-12 0-1.54-.29-3.011-.818-4.364zM12 16.364a4.364 4.364 0 1 1 0-8.728 4.364 4.364 0 0 1 0 8.728Z" />
            </svg>
            <span className="bga-review-install-label">
              <span>Install for Chrome</span>
              <small>Chrome Web Store</small>
            </span>
          </a>
          <a
            className="bga-review-install bga-review-install-firefox"
            href="https://addons.mozilla.org/en-GB/firefox/addon/carcassonne-lab-bga-review/"
            rel="noreferrer"
            target="_blank"
          >
            <svg
              className="bga-review-browser-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M8.824 7.287c.008 0 .004 0 0 0zm-2.8-1.4c.006 0 .003 0 0 0zm16.754 2.161c-.505-1.215-1.53-2.528-2.333-2.943.654 1.283 1.033 2.57 1.177 3.53l.002.02c-1.314-3.278-3.544-4.6-5.366-7.477-.091-.147-.184-.292-.273-.446a3.545 3.545 0 01-.13-.24 2.118 2.118 0 01-.172-.46.03.03 0 00-.027-.03.038.038 0 00-.021 0l-.006.001a.037.037 0 00-.01.005L15.624 0c-2.585 1.515-3.657 4.168-3.932 5.856a6.197 6.197 0 00-2.305.587.297.297 0 00-.147.37c.057.162.24.24.396.17a5.622 5.622 0 012.008-.523l.067-.005a5.847 5.847 0 011.957.222l.095.03a5.816 5.816 0 01.616.228c.08.036.16.073.238.112l.107.055a5.835 5.835 0 01.368.211 5.953 5.953 0 012.034 2.104c-.62-.437-1.733-.868-2.803-.681 4.183 2.09 3.06 9.292-2.737 9.02a5.164 5.164 0 01-1.513-.292 4.42 4.42 0 01-.538-.232c-1.42-.735-2.593-2.121-2.74-3.806 0 0 .537-2 3.845-2 .357 0 1.38-.998 1.398-1.287-.005-.095-2.029-.9-2.817-1.677-.422-.416-.622-.616-.8-.767a3.47 3.47 0 00-.301-.227 5.388 5.388 0 01-.032-2.842c-1.195.544-2.124 1.403-2.8 2.163h-.006c-.46-.584-.428-2.51-.402-2.913-.006-.025-.343.176-.389.206-.406.29-.787.616-1.136.974-.397.403-.76.839-1.085 1.303a9.816 9.816 0 00-1.562 3.52c-.003.013-.11.487-.19 1.073-.013.09-.026.181-.037.272a7.8 7.8 0 00-.069.667l-.002.034-.023.387-.001.06C.386 18.795 5.593 24 12.016 24c5.752 0 10.527-4.176 11.463-9.661.02-.149.035-.298.052-.448.232-1.994-.025-4.09-.753-5.844z" />
            </svg>
            <span className="bga-review-install-label">
              <span>Install for Firefox</span>
              <small>Firefox Add-Ons</small>
            </span>
          </a>
        </div>
        <p className="bga-review-support">
          The Chrome extension also works with Edge, Brave, Opera, and Vivaldi.
        </p>
        <ol className="bga-review-steps">
          <li>
            <div className="bga-review-step-content">
              Install the extension, then sign in to{" "}
              <a
                href="https://boardgamearena.com"
                rel="noreferrer"
                target="_blank"
              >
                Board Game Arena
              </a>
              . Refresh any BGA tabs you already had open.
            </div>
          </li>
          <li>
            <div className="bga-review-step-content">
              Find a completed Carcassonne game in your game history, or open
              its finished table or replay page.
            </div>
          </li>
          <li>
            <div className="bga-review-step-content">
              Click <strong>Review in Lab</strong>. The game opens in
              Carcassonne Lab in a new tab by default, with the board, players,
              and their colors.
            </div>
          </li>
        </ol>
      </section>
      <details className="bga-review-backup">
        <summary>Alternative: use the bookmarklet</summary>
        <div className="bga-review-backup-content">
          <p>
            Prefer a bookmark or waiting for Firefox? This small browser
            shortcut lets you import a game without installing an extension. Set
            it up once in a desktop browser with a bookmarks bar.
          </p>
          <ol className="bga-review-steps">
            <li>
              <div className="bga-review-step-content">
                Make sure your browser&apos;s bookmarks bar is visible.
              </div>
            </li>
            <li>
              <div className="bga-review-step-content">
                Drag the button below to your bookmarks bar.
                <a
                  className="bga-review-shortcut"
                  draggable
                  onClick={(event) => event.preventDefault()}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/uri-list", bookmarklet);
                    event.dataTransfer.setData("text/plain", bookmarklet);
                  }}
                  ref={bookmarkletRef}
                  title="Drag to your bookmarks bar"
                >
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined"
                  />
                  Review in Lab
                </a>
              </div>
            </li>
            <li>
              <div className="bga-review-step-content">
                Open a completed Carcassonne game on{" "}
                <a
                  href="https://boardgamearena.com"
                  rel="noreferrer"
                  target="_blank"
                >
                  Board Game Arena
                </a>
                , then select <strong>Review in Lab</strong> from your bookmarks
                bar.
              </div>
            </li>
          </ol>
          <details className="bga-review-manual">
            <summary>Can’t drag the button? Add it manually</summary>
            <p>
              Create a bookmark named <strong>Review in Lab</strong>. Copy all
              the code below into its URL or address field, then save it to your
              bookmarks bar.
            </p>
            <label htmlFor="bga-bookmarklet-code">Bookmarklet code</label>
            <textarea
              id="bga-bookmarklet-code"
              readOnly
              rows={3}
              value={bookmarklet}
              onFocus={(event) => event.currentTarget.select()}
              spellCheck={false}
            />
          </details>
        </div>
      </details>
    </div>
  );
}

function getCurrentAppUrl() {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}`;
}

function GameSearchView({
  setState,
  state,
}: {
  setState: Dispatch<SetStateAction<GameSearchState>>;
  state: GameSearchState;
}) {
  const { error, games, page, pageSize, query, status, submittedQuery, total } =
    state;
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");

  const submitSearch = useCallback(
    (event?: FormEvent) => {
      event?.preventDefault();
      const nextSubmittedQuery = { ...query };

      setLoadMoreError("");
      setState((current) => ({
        ...current,
        games: [],
        total: 0,
        status: "loading",
        error: "",
      }));

      searchGames({
        ...toSearchQuery(nextSubmittedQuery),
        page: 1,
        pageSize: SEARCH_PAGE_SIZE,
      })
        .then((response) => {
          setState((current) => ({
            ...current,
            games: response.games,
            total: response.total,
            page: response.page,
            pageSize: response.pageSize,
            submittedQuery: nextSubmittedQuery,
            status: "success",
          }));
        })
        .catch((caughtError) => {
          setState((current) => ({
            ...current,
            games: [],
            total: 0,
            error:
              caughtError instanceof Error
                ? caughtError.message
                : "Search failed",
            status: "error",
          }));
        });
    },
    [query, setState],
  );

  const loadMore = useCallback(() => {
    setIsLoadingMore(true);
    setLoadMoreError("");

    searchGames({
      ...toSearchQuery(submittedQuery),
      page: page + 1,
      pageSize,
    })
      .then((response) => {
        setState((current) => {
          const existingIds = new Set(current.games.map((game) => game.id));
          return {
            ...current,
            games: [
              ...current.games,
              ...response.games.filter((game) => !existingIds.has(game.id)),
            ],
            page: response.page,
            pageSize: response.pageSize,
            total: response.total,
          };
        });
      })
      .catch((caughtError) => {
        setLoadMoreError(
          caughtError instanceof Error
            ? caughtError.message
            : "Could not load more games",
        );
      })
      .finally(() => setIsLoadingMore(false));
  }, [page, pageSize, setState, submittedQuery]);

  useEffect(() => {
    if (status !== "idle") return;
    submitSearch();
  }, [status, submitSearch]);

  const updateQuery = <Field extends keyof typeof query>(
    field: Field,
    value: (typeof query)[Field],
  ) => {
    setState((current) => ({
      ...current,
      query: { ...current.query, [field]: value },
    }));
  };

  const hasFilters =
    query.players.length > 0 ||
    query.gameId !== emptySearch.gameId ||
    query.minElo !== emptySearch.minElo ||
    query.maxElo !== emptySearch.maxElo ||
    query.startedAfter !== emptySearch.startedAfter ||
    query.startedBefore !== emptySearch.startedBefore;
  const advancedFilterCount = [
    Boolean(query.gameId.trim()),
    query.minElo !== ELO_MIN || query.maxElo !== ELO_MAX,
    Boolean(query.startedAfter),
    Boolean(query.startedBefore),
  ].filter(Boolean).length;

  return (
    <>
      <form className="catalog-form" onSubmit={submitSearch}>
        <div className="catalog-field catalog-players-field">
          <PlayerMultiCombobox
            id="catalog-players"
            onPlayersChange={(players) => updateQuery("players", players)}
            players={query.players}
          />
        </div>
        <details className="catalog-advanced-filters">
          <summary>
            <span className="catalog-advanced-label">
              <span className="material-symbols-outlined">tune</span>
              More filters
            </span>
            {advancedFilterCount > 0 && (
              <span className="catalog-filter-count">
                {advancedFilterCount} active
              </span>
            )}
          </summary>
          <div className="catalog-advanced-grid">
            <EloRangeField
              max={query.maxElo}
              min={query.minElo}
              onChange={(minElo, maxElo) =>
                setState((current) => ({
                  ...current,
                  query: { ...current.query, minElo, maxElo },
                }))
              }
            />
            <div className="catalog-field">
              <label htmlFor="catalog-after">Played after</label>
              <input
                id="catalog-after"
                onChange={(event) =>
                  updateQuery("startedAfter", event.target.value)
                }
                type="date"
                value={query.startedAfter}
              />
            </div>
            <div className="catalog-field">
              <label htmlFor="catalog-before">Played before</label>
              <input
                id="catalog-before"
                onChange={(event) =>
                  updateQuery("startedBefore", event.target.value)
                }
                type="date"
                value={query.startedBefore}
              />
            </div>
            <div className="catalog-field catalog-game-id-field">
              <label htmlFor="catalog-game-id">Game ID</label>
              <input
                id="catalog-game-id"
                onChange={(event) => updateQuery("gameId", event.target.value)}
                placeholder="e.g. 921001"
                value={query.gameId}
              />
            </div>
          </div>
        </details>
        <div className="catalog-form-actions">
          {hasFilters && (
            <button
              className="catalog-reset-button"
              onClick={() =>
                setState((current) => ({
                  ...current,
                  query: { ...emptySearch },
                }))
              }
              type="button"
            >
              Reset filters
            </button>
          )}
          <button
            className="catalog-primary-button"
            disabled={status === "loading"}
            type="submit"
          >
            <span className="material-symbols-outlined">search</span>
            {status === "loading" ? "Searching" : "Search games"}
          </button>
        </div>
      </form>
      <CatalogStatus status={status} error={error} />
      {status === "success" && (
        <>
          <GameResultsList games={games} heading="Results" total={total} />
          {games.length < total && (
            <div className="catalog-load-more">
              <button
                className="catalog-load-more-button"
                disabled={isLoadingMore}
                onClick={loadMore}
                type="button"
              >
                {isLoadingMore ? "Loading more..." : "Load more games"}
              </button>
              {loadMoreError && (
                <p className="catalog-status catalog-error" role="alert">
                  {loadMoreError}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

function EloRangeField({
  max,
  min,
  onChange,
}: {
  max: number;
  min: number;
  onChange: (min: number, max: number) => void;
}) {
  const rangeStart = ((min - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100;
  const rangeEnd = ((max - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100;
  const isAnyRating = min === ELO_MIN && max === ELO_MAX;
  const rangeStyle = {
    "--elo-range-start": `${rangeStart}%`,
    "--elo-range-end": `${rangeEnd}%`,
  } as CSSProperties;

  return (
    <fieldset className="catalog-field catalog-elo-field">
      <legend>Player Elo</legend>
      <output>
        {isAnyRating
          ? "Any rating"
          : `${min} - ${max === ELO_MAX ? `${max}+` : max}`}
      </output>
      <div className="catalog-dual-range" style={rangeStyle}>
        <div className="catalog-range-track" aria-hidden="true"></div>
        <input
          aria-label="Minimum player Elo"
          max={ELO_MAX}
          min={ELO_MIN}
          onChange={(event) =>
            onChange(Math.min(Number(event.target.value), max - ELO_STEP), max)
          }
          step={ELO_STEP}
          type="range"
          value={min}
        />
        <input
          aria-label="Maximum player Elo"
          max={ELO_MAX}
          min={ELO_MIN}
          onChange={(event) =>
            onChange(min, Math.max(Number(event.target.value), min + ELO_STEP))
          }
          step={ELO_STEP}
          type="range"
          value={max}
        />
      </div>
      <div className="catalog-range-scale" aria-hidden="true">
        <span>{ELO_MIN}</span>
        <span>{ELO_MAX / 2}</span>
        <span>{ELO_MAX}+</span>
      </div>
    </fieldset>
  );
}

function usePlayerSuggestions(prefix: string) {
  const [suggestions, setSuggestions] = useState<CatalogPlayerSuggestion[]>([]);

  useEffect(() => {
    return loadPlayerSuggestionsDebounced(prefix, setSuggestions);
  }, [prefix]);

  return suggestions;
}

function PlayerMultiCombobox({
  id,
  onPlayersChange,
  players,
}: {
  id: string;
  onPlayersChange: (players: CatalogPlayerSuggestion[]) => void;
  players: CatalogPlayerSuggestion[];
}) {
  const [value, setValue] = useState("");
  const suggestions = usePlayerSuggestions(value).filter(
    (suggestion) =>
      !players.some((selectedPlayer) => selectedPlayer.id === suggestion.id),
  );

  const selectPlayer = (player: CatalogPlayerSuggestion) => {
    if (!players.some((selectedPlayer) => selectedPlayer.id === player.id)) {
      onPlayersChange([...players, player]);
    }
    setValue("");
  };

  return (
    <ComboboxProvider
      setSelectedValue={(selectedValue) => {
        if (typeof selectedValue !== "string") return;
        const player = suggestions.find(
          (suggestion) => suggestion.id === selectedValue,
        );
        if (player) selectPlayer(player);
      }}
      setValue={setValue}
      value={value}
    >
      <label htmlFor={id}>Players</label>
      <div className="catalog-player-picker">
        {players.map((player) => (
          <span className="catalog-player-chip" key={player.id}>
            {player.name}
            <button
              aria-label={`Remove ${player.name}`}
              onClick={() =>
                onPlayersChange(
                  players.filter(
                    (selectedPlayer) => selectedPlayer.id !== player.id,
                  ),
                )
              }
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                close
              </span>
            </button>
          </span>
        ))}
        <Combobox
          autoComplete="list"
          autoSelect
          className="catalog-combobox-input"
          id={id}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !value && players.length > 0) {
              onPlayersChange(players.slice(0, -1));
            }
          }}
          placeholder={
            players.length > 0 ? "Add another player" : "Search players"
          }
        />
      </div>
      {suggestions.length > 0 && (
        <ComboboxPopover className="catalog-combobox-popover" gutter={4}>
          {suggestions.map((player) => (
            <ComboboxItem
              className="catalog-combobox-item"
              key={player.id}
              setValueOnClick={false}
              value={player.id}
            >
              {player.name}
            </ComboboxItem>
          ))}
        </ComboboxPopover>
      )}
    </ComboboxProvider>
  );
}

function TournamentBrowseView({
  setState,
  state,
}: {
  setState: Dispatch<SetStateAction<TournamentBrowseState>>;
  state: TournamentBrowseState;
}) {
  const {
    editions,
    error,
    games,
    selectedEdition,
    selectedStructure,
    selectedTournament,
    status,
    tournamentStructure,
    tournaments,
  } = state;
  const [searchParams, setSearchParams] = useSearchParams();
  const [expandedStructurePath, setExpandedStructurePath] = useState<number[]>(
    [],
  );
  const browseLocation = readTournamentBrowseLocation(searchParams) ?? {};
  const { editionId, stageId, tournamentId } = browseLocation;

  const navigateTo = (nextLocation: TournamentBrowseLocation) => {
    setSearchParams(
      new URLSearchParams(
        getTournamentBrowseSearch(searchParams, nextLocation).slice(1),
      ),
    );
  };

  useEffect(() => {
    let cancelled = false;
    let loadedTournaments: Tournament[] = [];
    let loadedEditions: TournamentEdition[] = [];
    let loadedStructure: TournamentStructureNode[] = [];
    let loadedGames: CatalogGameSummary[] = [];
    let nextTournament: TournamentNavigationTournament | null = null;
    let nextEdition: TournamentNavigationEdition | null = null;
    let nextStructure: TournamentStructureNode | null = null;

    setState((current) => ({
      ...current,
      error: "",
      status: "loading",
    }));

    const loadLocation = async () => {
      try {
        const navigation = await getTournamentNavigation();
        loadedTournaments = navigation.tournaments;

        if (tournamentId) {
          nextTournament =
            navigation.tournaments.find(
              (tournament) => tournament.id === tournamentId,
            ) ?? null;
          if (!nextTournament) throw new Error("Tournament not found");

          loadedEditions = nextTournament.editions;
        }

        if (editionId) {
          nextEdition =
            nextTournament?.editions.find(
              (edition) => edition.id === editionId,
            ) ?? null;
          if (!nextEdition) throw new Error("Tournament edition not found");

          loadedStructure = nextEdition.structure;
        }

        if (stageId !== undefined) {
          nextStructure = findTournamentStructureNode(loadedStructure, stageId);
          if (!nextStructure) throw new Error("Tournament stage not found");

          loadedGames = await listEditionTournamentStructureGames(
            editionId!,
            stageId,
          );
        }

        if (cancelled) return;
        setState({
          editions: loadedEditions,
          error: "",
          games: loadedGames,
          selectedEdition: nextEdition,
          selectedStructure: nextStructure,
          selectedTournament: nextTournament,
          status: "success",
          tournamentStructure: loadedStructure,
          tournaments: loadedTournaments,
        });
      } catch (caughtError) {
        if (cancelled) return;
        setState({
          editions: loadedEditions,
          error:
            caughtError instanceof Error
              ? caughtError.message
              : "Could not load tournaments",
          games: loadedGames,
          selectedEdition: nextEdition,
          selectedStructure: nextStructure,
          selectedTournament: nextTournament,
          status: "error",
          tournamentStructure: loadedStructure,
          tournaments: loadedTournaments,
        });
      }
    };

    void loadLocation();
    return () => {
      cancelled = true;
    };
  }, [editionId, setState, stageId, tournamentId]);

  const chooseTournament = (tournament: Tournament) => {
    navigateTo({ tournamentId: tournament.id });
  };

  const chooseEdition = (edition: TournamentEdition) => {
    navigateTo({ tournamentId: selectedTournament!.id, editionId: edition.id });
  };

  const chooseStructure = (structure: TournamentStructureNode) => {
    navigateTo({
      tournamentId: selectedTournament!.id,
      editionId: selectedEdition!.id,
      stageId: structure.id,
    });
  };

  const showTournaments = () => navigateTo({});

  const showEditions = () => {
    navigateTo({ tournamentId: selectedTournament!.id });
  };

  const showStructure = (structure?: TournamentStructureNode) => {
    const structurePath = structure
      ? findTournamentStructureNavigationPath(tournamentStructure, structure.id)
      : null;
    setExpandedStructurePath(structurePath?.map((node) => node.id) ?? []);
    navigateTo({
      tournamentId: selectedTournament!.id,
      editionId: selectedEdition!.id,
    });
  };

  const selectedStructurePath = selectedStructure
    ? (findTournamentStructureNavigationPath(
        tournamentStructure,
        selectedStructure.id,
      ) ?? [selectedStructure])
    : [];

  return (
    <div className="catalog-browser">
      {selectedTournament && (
        <TournamentTrail
          onShowEditions={showEditions}
          onShowStructure={showStructure}
          onShowTournaments={showTournaments}
          selectedEdition={selectedEdition}
          selectedStructurePath={selectedStructurePath}
          selectedTournament={selectedTournament}
        />
      )}
      {!selectedStructure && selectedTournament && (
        <TournamentBrowserIntro
          selectedEdition={selectedEdition}
          selectedTournament={selectedTournament}
          tournamentStructure={tournamentStructure}
        />
      )}
      <CatalogStatus status={status} error={error} />
      {status === "success" && !selectedTournament && (
        <div className="catalog-card-grid catalog-tournament-grid">
          {tournaments.map((tournament) => (
            <button
              className="catalog-browser-card catalog-tournament-card"
              key={tournament.id}
              onClick={() => chooseTournament(tournament)}
              type="button"
            >
              <TournamentIcon
                className="catalog-card-icon"
                tournament={tournament}
              />
              <span className="catalog-card-copy">
                <small>Competition</small>
                <strong>{tournament.name}</strong>
                <span>Browse editions and results</span>
              </span>
              <span
                aria-hidden="true"
                className="catalog-card-arrow material-symbols-outlined"
              >
                arrow_forward
              </span>
            </button>
          ))}
        </div>
      )}
      {status === "success" && selectedTournament && !selectedEdition && (
        <div className="catalog-card-grid catalog-edition-grid">
          {editions.map((edition, index) => (
            <button
              className="catalog-browser-card catalog-edition-card"
              key={edition.id}
              onClick={() => chooseEdition(edition)}
              type="button"
            >
              <span
                aria-hidden="true"
                className="catalog-card-icon material-symbols-outlined"
              >
                schedule
              </span>
              <span className="catalog-card-copy">
                <span className="catalog-edition-title">
                  <strong>{edition.name}</strong>
                  {index === 0 && (
                    <small className="catalog-latest-badge">Latest</small>
                  )}
                </span>
                <span>
                  {formatDateRange(edition.startDate, edition.finishDate)}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="catalog-card-arrow material-symbols-outlined"
              >
                chevron_right
              </span>
            </button>
          ))}
        </div>
      )}
      {status === "success" && selectedEdition && !selectedStructure && (
        <div className="catalog-structure-browser">
          <TournamentStructureList
            initiallyExpandedIds={expandedStructurePath}
            nodes={tournamentStructure}
            onChoose={chooseStructure}
          />
          {!tournamentStructure.length && (
            <div className="catalog-empty-state">
              <span className="material-symbols-outlined" aria-hidden="true">
                social_leaderboard
              </span>
              <strong>No stages published yet</strong>
              <p>This edition does not have a tournament structure.</p>
            </div>
          )}
        </div>
      )}
      {status === "success" && selectedStructure && (
        <GameResultsList
          games={games}
          groupByDuel={
            selectedStructure.navigationMode === "team_match" ||
            selectedStructure.children.length === 0
          }
          heading={tournamentStructureTitle(selectedStructure)}
          showTournamentContext={false}
          total={games.length}
        />
      )}
      <p className="catalog-submit-game">
        Missing a game from a tournament?{" "}
        <a
          href="https://docs.google.com/forms/d/e/1FAIpQLSdZbYfhQxFz1D-7YwuCWjOdIY0pivSw3Bp6PuUVP_rmcquQkA/viewform"
          rel="noreferrer"
          target="_blank"
        >
          Submit it here.
        </a>
      </p>
    </div>
  );
}

function TournamentTrail({
  onShowEditions,
  onShowStructure,
  onShowTournaments,
  selectedEdition,
  selectedStructurePath,
  selectedTournament,
}: {
  onShowEditions: () => void;
  onShowStructure: (structure?: TournamentStructureNode) => void;
  onShowTournaments: () => void;
  selectedEdition: TournamentEdition | null;
  selectedStructurePath: TournamentStructureNode[];
  selectedTournament: Tournament | null;
}) {
  const selectedStructure =
    selectedStructurePath[selectedStructurePath.length - 1] ?? null;
  const breadcrumbs = tournamentStructureBreadcrumbs(
    selectedEdition,
    selectedStructurePath,
  );

  return (
    <nav aria-label="Tournament navigation" className="catalog-trail">
      {selectedTournament ? (
        <button onClick={onShowTournaments} type="button">
          Tournaments
        </button>
      ) : (
        <span aria-current="page">Tournaments</span>
      )}
      {selectedTournament && (
        <>
          <span
            aria-hidden="true"
            className="material-symbols-outlined catalog-trail-separator"
          >
            chevron_right
          </span>
          {selectedEdition ? (
            <button onClick={onShowEditions} type="button">
              {selectedTournament.name}
            </button>
          ) : (
            <span aria-current="page">{selectedTournament.name}</span>
          )}
        </>
      )}
      {selectedEdition && (
        <>
          <span
            aria-hidden="true"
            className="material-symbols-outlined catalog-trail-separator"
          >
            chevron_right
          </span>
          {selectedStructure ? (
            <button
              aria-current={breadcrumbs.length === 0 ? "page" : undefined}
              onClick={() => onShowStructure()}
              type="button"
            >
              {selectedEdition.name}
            </button>
          ) : (
            <span aria-current="page">{selectedEdition.name}</span>
          )}
        </>
      )}
      {breadcrumbs.map((structure, index) => (
        <Fragment key={structure.id}>
          <span
            aria-hidden="true"
            className="material-symbols-outlined catalog-trail-separator"
          >
            chevron_right
          </span>
          {index < breadcrumbs.length - 1 ? (
            <button onClick={() => onShowStructure(structure)} type="button">
              {structure.name}
            </button>
          ) : (
            <span aria-current="page">{structure.name}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

function TournamentBrowserIntro({
  selectedEdition,
  selectedTournament,
  tournamentStructure,
}: {
  selectedEdition: TournamentEdition | null;
  selectedTournament: Tournament;
  tournamentStructure: TournamentStructureNode[];
}) {
  if (selectedEdition) {
    const duelCount = tournamentStructure.reduce(
      (total, node) => total + tournamentStructureDuelCount(node),
      0,
    );
    return (
      <header className="catalog-browser-intro">
        <TournamentIcon
          className="catalog-browser-intro-icon"
          fallbackIcon="social_leaderboard"
          tournament={selectedTournament}
        />
        <span className="catalog-browser-intro-copy">
          <small>{selectedTournament.name}</small>
          <strong>{selectedEdition.name}</strong>
          <span>
            {formatDateRange(
              selectedEdition.startDate,
              selectedEdition.finishDate,
            )}
          </span>
          <TournamentLink tournament={selectedTournament} />
        </span>
        {tournamentStructure.length > 0 && (
          <span className="catalog-browser-stats">
            <span>{formatCount(duelCount, "duel")}</span>
          </span>
        )}
      </header>
    );
  }

  return (
    <header className="catalog-browser-intro">
      <TournamentIcon
        className="catalog-browser-intro-icon"
        tournament={selectedTournament}
      />
      <span className="catalog-browser-intro-copy">
        <small>Competition</small>
        <strong>{selectedTournament.name}</strong>
        <span>Select an edition to explore its stages and results.</span>
        <TournamentLink tournament={selectedTournament} />
      </span>
    </header>
  );
}

function TournamentIcon({
  className,
  fallbackIcon = "trophy",
  tournament,
}: {
  className: string;
  fallbackIcon?: string;
  tournament: Tournament;
}) {
  const iconPath = tournamentIconPath(tournament.icon);

  return (
    <span
      aria-hidden="true"
      className={`${className} catalog-tournament-icon-container${iconPath ? " catalog-tournament-icon" : " material-symbols-outlined"}`}
    >
      {iconPath ? <img alt="" src={iconPath} /> : fallbackIcon}
    </span>
  );
}

function TournamentLink({ tournament }: { tournament: Tournament }) {
  if (!tournament.url) return null;

  return (
    <a
      className="catalog-external-link catalog-tournament-link"
      href={tournament.url}
      rel="noreferrer"
      target="_blank"
      title={`Open the ${tournament.name} website`}
    >
      Tournament website
      <span className="material-symbols-outlined" aria-hidden="true">
        open_in_new
      </span>
    </a>
  );
}

function TournamentStructureList({
  initiallyExpandedIds = [],
  nodes,
  onChoose,
}: {
  initiallyExpandedIds?: number[];
  nodes: TournamentStructureNode[];
  onChoose: (structure: TournamentStructureNode) => void;
}) {
  const visibleNodes = flattenTournamentStructureNavigation(nodes);
  const [expandedIds, setExpandedIds] = useState(
    () =>
      new Set([
        ...nodes
          .filter(
            (node) =>
              node.navigationMode === "normal" && node.children.length > 0,
          )
          .map((node) => node.id),
        ...initiallyExpandedIds,
      ]),
  );

  const toggleExpanded = (nodeId: number) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  return (
    <TournamentStructureNodes
      expandedIds={expandedIds}
      nodes={visibleNodes}
      onChoose={onChoose}
      onToggle={toggleExpanded}
    />
  );
}

function TournamentStructureNodes({
  expandedIds,
  nodes,
  onChoose,
  onToggle,
}: {
  expandedIds: Set<number>;
  nodes: TournamentStructureNode[];
  onChoose: (structure: TournamentStructureNode) => void;
  onToggle: (nodeId: number) => void;
}) {
  return (
    <div className="catalog-structure-tree">
      {nodes.map((node) => {
        const title = tournamentStructureTitle(node);
        const canExpand = node.children.length > 0;
        const expanded = expandedIds.has(node.id);
        const visibleDuelCount =
          node.duelCount ||
          node.children.reduce(
            (total, child) => total + tournamentStructureDuelCount(child),
            0,
          );

        return (
          <div className="catalog-structure-node" key={node.id}>
            {node.gameCount > 0 ? (
              <button
                className="catalog-structure-card"
                onClick={() => onChoose(node)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className="catalog-structure-icon material-symbols-outlined"
                >
                  emoji_events
                </span>
                <span className="catalog-structure-copy">
                  <strong>{title}</strong>
                  <small>View match results</small>
                </span>
                <span className="catalog-structure-end">
                  <span className="catalog-game-count">
                    {formatCount(visibleDuelCount, "duel")}
                  </span>
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined"
                  >
                    chevron_right
                  </span>
                </span>
              </button>
            ) : canExpand ? (
              <button
                aria-controls={`catalog-structure-children-${node.id}`}
                aria-expanded={expanded}
                className="catalog-structure-group"
                onClick={() => onToggle(node.id)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className="catalog-structure-icon material-symbols-outlined"
                >
                  stacks
                </span>
                <span className="catalog-structure-copy">
                  <strong>{title}</strong>
                </span>
                <span className="catalog-structure-end">
                  <span className="catalog-game-count">
                    {formatCount(visibleDuelCount, "duel")}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`catalog-structure-toggle material-symbols-outlined ${expanded ? "is-expanded" : ""}`}
                  >
                    chevron_right
                  </span>
                </span>
              </button>
            ) : (
              <div className="catalog-structure-group">
                <span
                  aria-hidden="true"
                  className="catalog-structure-icon material-symbols-outlined"
                >
                  stacks
                </span>
                <span className="catalog-structure-copy">
                  <strong>{title}</strong>
                </span>
                <span className="catalog-game-count">
                  {formatCount(visibleDuelCount, "duel")}
                </span>
              </div>
            )}
            {canExpand && (node.gameCount > 0 || expanded) && (
              <div
                className="catalog-structure-children"
                id={`catalog-structure-children-${node.id}`}
              >
                <TournamentStructureNodes
                  expandedIds={expandedIds}
                  nodes={node.children}
                  onChoose={onChoose}
                  onToggle={onToggle}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function tournamentStructureDuelCount(node: TournamentStructureNode): number {
  return (
    node.duelCount +
    node.children.reduce(
      (total, child) => total + tournamentStructureDuelCount(child),
      0,
    )
  );
}

function formatCount(count: number, singular: string) {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function toSearchQuery(query: {
  gameId: string;
  players: CatalogPlayerSuggestion[];
  minElo: number;
  maxElo: number;
  startedAfter: string;
  startedBefore: string;
}): GameSearchQuery {
  return {
    gameId: cleanText(query.gameId),
    playerIds: query.players.map((player) => player.id),
    minElo: query.minElo === ELO_MIN ? undefined : query.minElo,
    maxElo: query.maxElo === ELO_MAX ? undefined : query.maxElo,
    startedAfter: query.startedAfter
      ? `${query.startedAfter}T00:00:00.000Z`
      : undefined,
    startedBefore: query.startedBefore
      ? `${query.startedBefore}T23:59:59.999Z`
      : undefined,
  };
}

function cleanText(value: string) {
  const trimmedValue = value.trim();
  return trimmedValue || undefined;
}

function CatalogStatus({
  error,
  status,
}: {
  error: string;
  status: LoadState;
}) {
  if (status === "loading") {
    return (
      <p className="catalog-status" role="status">
        Loading...
      </p>
    );
  }

  if (status === "error") {
    return (
      <p className="catalog-status catalog-error" role="alert">
        {error}
      </p>
    );
  }

  return null;
}

function GameResultsList({
  games,
  groupByDuel = false,
  heading,
  showTournamentContext = true,
  total,
}: {
  games: CatalogGameSummary[];
  groupByDuel?: boolean;
  heading: string;
  showTournamentContext?: boolean;
  total: number;
}) {
  if (!games.length) {
    return <p className="catalog-status">No games found.</p>;
  }

  const duelGroups = groupByDuel ? groupCatalogGamesByDuel(games) : null;
  const countLabel = duelGroups
    ? `${duelGroups.length} ${duelGroups.length === 1 ? "duel" : "duels"} · ${games.length} ${games.length === 1 ? "game" : "games"}`
    : games.length < total
      ? `Showing ${games.length} of ${total} games`
      : `${total} ${total === 1 ? "game" : "games"}`;

  return (
    <section className="catalog-results-section" aria-label={heading}>
      <div className="catalog-results-heading">
        <h2>{heading}</h2>
        <span>{countLabel}</span>
      </div>
      {duelGroups ? (
        <div className="catalog-duel-groups">
          {duelGroups.map((group) => (
            <DuelResultGroup group={group} key={group.key} />
          ))}
        </div>
      ) : (
        <GameResultRows
          games={games}
          label={`${heading} games`}
          showTournamentContext={showTournamentContext}
        />
      )}
    </section>
  );
}

function DuelResultGroup({ group }: { group: CatalogGameDuelGroup }) {
  const players = summarizeCatalogGameDuel(group);
  const highestWins = Math.max(...players.map((player) => player.wins));
  const leaders = players.filter((player) => player.wins === highestWins);
  const hasWinner = highestWins > 0 && leaders.length === 1;
  const playerNames = players.map(({ player }) => player.name);

  return (
    <section
      aria-label={`${playerNames.join(" versus ")} duel`}
      className="catalog-duel-group"
    >
      <header className="catalog-duel-kicker">
        <span>Duel</span>
        <span>
          {group.games.length} {group.games.length === 1 ? "game" : "games"}
        </span>
      </header>
      <div className="catalog-matchup catalog-duel-scoreboard">
        {players.map(({ player, wins }, index) => (
          <Fragment key={catalogPlayerIdentity(player)}>
            {index > 0 && (
              <span aria-hidden="true" className="catalog-versus">
                vs
              </span>
            )}
            <div
              className={`catalog-player-summary catalog-duel-player ${hasWinner && wins === highestWins ? "is-winner" : ""}`}
            >
              <span className="catalog-player-identity">
                <span className="catalog-player-name-row">
                  <strong>{player.name}</strong>
                  {hasWinner && wins === highestWins && (
                    <span
                      aria-label="Duel winner"
                      className="material-symbols-outlined catalog-winner-icon"
                      title="Duel winner"
                    >
                      emoji_events
                    </span>
                  )}
                </span>
                {player.elo !== null && (
                  <span className="catalog-player-elo">Elo {player.elo}</span>
                )}
              </span>
              <strong className="catalog-duel-wins">
                <span>{wins}</span>
                <small>{wins === 1 ? "win" : "wins"}</small>
              </strong>
            </div>
          </Fragment>
        ))}
      </div>
      <div
        aria-label={`${playerNames.join(" versus ")} game results`}
        className="catalog-duel-games"
        role="list"
      >
        {group.games.map((game, index) => (
          <DuelGameRow
            duelPlayers={group.players}
            game={game}
            gameNumber={index + 1}
            key={game.id}
          />
        ))}
      </div>
    </section>
  );
}

function DuelGameRow({
  duelPlayers,
  game,
  gameNumber,
}: {
  duelPlayers: CatalogGameSummary["players"];
  game: CatalogGameSummary;
  gameNumber: number;
}) {
  const winningPlayerIds = new Set(
    catalogGameWinnerIndexes(game).map((index) =>
      catalogPlayerIdentity(game.players[index]),
    ),
  );
  const scores = duelPlayers.map((duelPlayer) => {
    const identity = catalogPlayerIdentity(duelPlayer);
    const gamePlayer = game.players.find(
      (player) => catalogPlayerIdentity(player) === identity,
    );
    return {
      identity,
      name: duelPlayer.name,
      score: gamePlayer?.score ?? null,
    };
  });

  return (
    <article className="catalog-duel-game" role="listitem">
      <span className="catalog-duel-game-number">Game {gameNumber}</span>
      <span
        aria-label={scores
          .map(({ name, score }) => `${name} ${score ?? "score unavailable"}`)
          .join(", ")}
        className="catalog-duel-game-score"
      >
        {scores.map(({ identity, score }, index) => (
          <Fragment key={identity}>
            {index > 0 && <span aria-hidden="true">–</span>}
            <strong
              className={winningPlayerIds.has(identity) ? "is-winner" : ""}
            >
              {formatScore(score)}
            </strong>
          </Fragment>
        ))}
      </span>
      <span className="catalog-duel-game-meta">
        <time dateTime={game.startTimestamp}>
          {formatCompactDateTime(game.startTimestamp)}
        </time>
        <span>{formatDuration(game.startTimestamp, game.endTimestamp)}</span>
        {game.bgaId && (
          <a
            className="catalog-bga-link"
            href={`https://boardgamearena.com/table?table=${encodeURIComponent(game.bgaId)}`}
            rel="noreferrer"
            target="_blank"
            title={`Open BGA #${game.bgaId}`}
          >
            BGA
            <span className="material-symbols-outlined" aria-hidden="true">
              open_in_new
            </span>
          </a>
        )}
        <TournamentGameLink compact url={game.url} />
      </span>
      <Link
        aria-label={`Review game ${gameNumber}: ${scores.map(({ name }) => name).join(" versus ")}`}
        className="catalog-review-button catalog-duel-review-button"
        title="Open game"
        to={getCatalogGameResolverPath(game)}
      >
        <span className="material-symbols-outlined">play_arrow</span>
        Review
      </Link>
    </article>
  );
}

function GameResultRows({
  games,
  label,
  showTournamentContext,
}: {
  games: CatalogGameSummary[];
  label: string;
  showTournamentContext: boolean;
}) {
  return (
    <div aria-label={label} className="catalog-results" role="list">
      {games.map((game) => (
        <GameResultRow
          game={game}
          key={game.id}
          showTournamentContext={showTournamentContext}
        />
      ))}
    </div>
  );
}

function GameResultRow({
  game,
  showTournamentContext,
}: {
  game: CatalogGameSummary;
  showTournamentContext: boolean;
}) {
  const tournamentContext = [
    game.tournamentName,
    game.tournamentEditionName,
    game.tournamentStructureName,
  ]
    .filter(Boolean)
    .join(" · ");
  const matchupLabel = game.players
    .map((player) =>
      [
        player.name,
        player.elo === null ? null : `Elo ${player.elo}`,
        `score ${player.score ?? "unknown"}`,
      ]
        .filter(Boolean)
        .join(", "),
    )
    .join(" versus ");
  const winnerIndexes = new Set(catalogGameWinnerIndexes(game));

  return (
    <article className="catalog-result" role="listitem">
      <header className="catalog-result-context">
        {showTournamentContext && tournamentContext && (
          <span className="catalog-event-name">{tournamentContext}</span>
        )}
        <time dateTime={game.startTimestamp}>
          {formatDateTime(game.startTimestamp)}
        </time>
      </header>
      <div
        aria-label={matchupLabel}
        className={`catalog-matchup ${game.players.length > 2 ? "is-multiplayer" : ""}`}
      >
        {game.players.map((player, index) => {
          const winner = winnerIndexes.has(index);
          return (
            <Fragment key={`${game.id}-${player.id}`}>
              {index > 0 && (
                <span aria-hidden="true" className="catalog-versus">
                  vs
                </span>
              )}
              <div
                className={`catalog-player-summary ${winner ? "is-winner" : ""}`}
              >
                <span className="catalog-player-identity">
                  <span className="catalog-player-name-row">
                    <strong>{player.name}</strong>
                    {winner && (
                      <span
                        aria-label="Winner"
                        className="material-symbols-outlined catalog-winner-icon"
                        title="Winner"
                      >
                        emoji_events
                      </span>
                    )}
                  </span>
                  {player.elo !== null && (
                    <span className="catalog-player-elo">Elo {player.elo}</span>
                  )}
                </span>
                <strong
                  aria-label={
                    player.score === null
                      ? "Score unavailable"
                      : `${player.score} points`
                  }
                  className="catalog-player-score"
                >
                  {formatScore(player.score)}
                </strong>
              </div>
            </Fragment>
          );
        })}
      </div>
      <footer className="catalog-result-footer">
        <div className="catalog-game-facts">
          <span
            className={`catalog-game-state ${game.endTimestamp ? "" : "is-live"}`}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {game.endTimestamp ? "schedule" : "pending"}
            </span>
            {formatDuration(game.startTimestamp, game.endTimestamp)}
          </span>
          {game.bgaId ? (
            <a
              className="catalog-bga-link"
              href={`https://boardgamearena.com/table?table=${encodeURIComponent(game.bgaId)}`}
              rel="noreferrer"
              target="_blank"
              title="Open the original game on Board Game Arena"
            >
              BGA #{game.bgaId}
              <span className="material-symbols-outlined" aria-hidden="true">
                open_in_new
              </span>
            </a>
          ) : (
            <span className="catalog-source-id">Game #{game.id}</span>
          )}
          <TournamentGameLink url={game.url} />
        </div>
        <Link
          aria-label={`Review ${game.players.map((player) => player.name).join(" versus ")}`}
          className="catalog-review-button"
          title="Open game"
          to={getCatalogGameResolverPath(game)}
        >
          <span className="material-symbols-outlined">play_arrow</span>
          Review
        </Link>
      </footer>
    </article>
  );
}

function TournamentGameLink({
  compact = false,
  url,
}: {
  compact?: boolean;
  url: string | null;
}) {
  if (!url) return null;

  return (
    <a
      className="catalog-external-link"
      href={url}
      rel="noreferrer"
      target="_blank"
      title="Open the game on the tournament website"
    >
      {compact ? "Game page" : "Tournament game"}
      <span className="material-symbols-outlined" aria-hidden="true">
        open_in_new
      </span>
    </a>
  );
}

function formatScore(score: number | null) {
  if (score === null) return "—";
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
    score,
  );
}

function formatCompactDateTime(timestamp: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatDateTime(timestamp: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

function formatDuration(startTimestamp: string, endTimestamp: string | null) {
  if (!endTimestamp) return "In progress";

  const durationMinutes = Math.max(
    1,
    Math.round(
      (new Date(endTimestamp).getTime() - new Date(startTimestamp).getTime()) /
        60000,
    ),
  );

  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

function formatDateRange(startDate: string, finishDate: string) {
  const formatter = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${formatter.format(new Date(`${startDate}T00:00:00Z`))} – ${formatter.format(new Date(`${finishDate}T00:00:00Z`))}`;
}

export default SearchPanel;
