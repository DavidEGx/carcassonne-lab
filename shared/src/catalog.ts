export type CatalogGamePlayer = {
  id: string;
  bgaId: string | null;
  color?: string | null;
  name: string;
  elo: number | null;
  score: number | null;
  rank: number | null;
};

export type CatalogPlayerSuggestion = {
  id: string;
  name: string;
};

export type CatalogGameSummary = {
  id: string;
  bgaId: string | null;
  url: string | null;
  tournamentEditionId: string | null;
  tournamentId: string | null;
  tournamentName?: string | null;
  tournamentEditionName?: string | null;
  tournamentStructureId: number | null;
  tournamentStructureName?: string | null;
  players: CatalogGamePlayer[];
  startTimestamp: string;
  endTimestamp: string | null;
};

export type CatalogGame = CatalogGameSummary & {
  replayAvailable: boolean;
  stackString: string | null;
  gameString: string | null;
  version: number | null;
  position: number | null;
};

export type Tournament = {
  id: string;
  icon: string | null;
  name: string;
  url: string | null;
};

export type TournamentEdition = {
  id: string;
  name: string;
  tournamentId: string;
  startDate: string;
  finishDate: string;
  rootStructureId: number | null;
};

export type TournamentStructureNode = {
  id: number;
  name: string;
  navigationMode: "normal" | "flatten" | "team_match";
  teamMatch?: {
    team1Name: string;
    team2Name: string;
    team1DuelWins: number;
    team2DuelWins: number;
  };
  gameCount: number;
  duelCount: number;
  children: TournamentStructureNode[];
};

export type TournamentNavigationEdition = TournamentEdition & {
  structure: TournamentStructureNode[];
};

export type TournamentNavigationTournament = Tournament & {
  editions: TournamentNavigationEdition[];
};

export type TournamentNavigation = {
  tournaments: TournamentNavigationTournament[];
};

export type GameSearchQuery = {
  gameId?: string;
  playerIds?: string[];
  minElo?: number;
  maxElo?: number;
  startedAfter?: string;
  startedBefore?: string;
  page?: number;
  pageSize?: number;
};

export type GameSearchResponse = {
  games: CatalogGameSummary[];
  total: number;
  page: number;
  pageSize: number;
};
