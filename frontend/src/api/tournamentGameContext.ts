import type {
  CatalogGameSummary,
  TournamentNavigation,
  TournamentNavigationEdition,
  TournamentNavigationTournament,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";

type TournamentGameContext = Pick<
  CatalogGameSummary,
  | "tournamentId"
  | "tournamentName"
  | "tournamentEditionId"
  | "tournamentEditionName"
  | "tournamentStructureId"
  | "tournamentStructureName"
>;

export function enrichGamesWithTournamentNavigation(
  games: CatalogGameSummary[],
  navigation: TournamentNavigation,
) {
  const contexts = tournamentContextsByStructureId(navigation);
  return games.map((game) => {
    if (game.tournamentStructureId === null) return game;
    const context = contexts.get(game.tournamentStructureId);
    return context ? { ...game, ...context } : game;
  });
}

function tournamentContextsByStructureId(navigation: TournamentNavigation) {
  const contexts = new Map<number, TournamentGameContext>();

  for (const tournament of navigation.tournaments) {
    for (const edition of tournament.editions) {
      addStructureContexts(contexts, tournament, edition, edition.structure);
    }
  }

  return contexts;
}

function addStructureContexts(
  contexts: Map<number, TournamentGameContext>,
  tournament: TournamentNavigationTournament,
  edition: TournamentNavigationEdition,
  nodes: TournamentStructureNode[],
) {
  for (const node of nodes) {
    contexts.set(node.id, {
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      tournamentEditionId: edition.id,
      tournamentEditionName: edition.name,
      tournamentStructureId: node.id,
      tournamentStructureName: node.name,
    });
    addStructureContexts(contexts, tournament, edition, node.children);
  }
}
