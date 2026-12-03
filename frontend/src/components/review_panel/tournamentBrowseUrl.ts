export const TOURNAMENT_PANEL_PARAM = "panel";
export const TOURNAMENT_PANEL_VALUE = "tournaments";
export const TOURNAMENT_ID_PARAM = "tournament";
export const TOURNAMENT_EDITION_ID_PARAM = "edition";
export const TOURNAMENT_STAGE_ID_PARAM = "stage";
const TOURNAMENT_BROWSE_STORAGE_KEY = "tournament-browse-location-v1";

export type TournamentBrowseLocation = {
  tournamentId?: string;
  editionId?: string;
  stageId?: number;
};

export function readTournamentBrowseLocation(
  search: string | URLSearchParams,
): TournamentBrowseLocation | null {
  const params = toSearchParams(search);
  if (params.get(TOURNAMENT_PANEL_PARAM) !== TOURNAMENT_PANEL_VALUE) {
    return null;
  }

  const tournamentId = params.get(TOURNAMENT_ID_PARAM) || undefined;
  const editionId = tournamentId
    ? params.get(TOURNAMENT_EDITION_ID_PARAM) || undefined
    : undefined;
  const rawStageId = editionId ? params.get(TOURNAMENT_STAGE_ID_PARAM) : null;
  const parsedStageId = rawStageId === null ? NaN : Number(rawStageId);
  const stageId =
    Number.isSafeInteger(parsedStageId) && parsedStageId > 0
      ? parsedStageId
      : undefined;

  return { tournamentId, editionId, stageId };
}

export function getTournamentBrowseSearch(
  search: string | URLSearchParams,
  location: TournamentBrowseLocation | null,
): string {
  const params = toSearchParams(search);

  params.delete(TOURNAMENT_PANEL_PARAM);
  params.delete(TOURNAMENT_ID_PARAM);
  params.delete(TOURNAMENT_EDITION_ID_PARAM);
  params.delete(TOURNAMENT_STAGE_ID_PARAM);

  if (location) {
    params.set(TOURNAMENT_PANEL_PARAM, TOURNAMENT_PANEL_VALUE);
    if (location.tournamentId) {
      params.set(TOURNAMENT_ID_PARAM, location.tournamentId);
      if (location.editionId) {
        params.set(TOURNAMENT_EDITION_ID_PARAM, location.editionId);
        if (location.stageId !== undefined) {
          params.set(TOURNAMENT_STAGE_ID_PARAM, String(location.stageId));
        }
      }
    }
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

type TournamentBrowseStorage = Pick<Storage, "getItem" | "setItem">;

export function rememberTournamentBrowseLocation(
  location: TournamentBrowseLocation,
  storage: TournamentBrowseStorage | null = getSessionStorage(),
) {
  if (!storage) return;

  try {
    storage.setItem(
      TOURNAMENT_BROWSE_STORAGE_KEY,
      JSON.stringify({ version: 1, location }),
    );
  } catch {
    // Remembering a browsing position is optional when storage is unavailable.
  }
}

export function readRememberedTournamentBrowseLocation(
  storage: TournamentBrowseStorage | null = getSessionStorage(),
): TournamentBrowseLocation | null {
  if (!storage) return null;

  try {
    const serialized = storage.getItem(TOURNAMENT_BROWSE_STORAGE_KEY);
    if (!serialized) return null;

    const stored = JSON.parse(serialized) as {
      location?: TournamentBrowseLocation;
      version?: number;
    };
    if (stored.version !== 1 || !stored.location) return null;

    const tournamentId = readNonEmptyString(stored.location.tournamentId);
    const editionId = tournamentId
      ? readNonEmptyString(stored.location.editionId)
      : undefined;
    const stageId =
      editionId &&
      Number.isSafeInteger(stored.location.stageId) &&
      stored.location.stageId! > 0
        ? stored.location.stageId
        : undefined;

    return { tournamentId, editionId, stageId };
  } catch {
    return null;
  }
}

function toSearchParams(search: string | URLSearchParams) {
  return new URLSearchParams(search);
}

function getSessionStorage(): Storage | null {
  try {
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}

function readNonEmptyString(value: unknown) {
  return typeof value === "string" && value ? value : undefined;
}
