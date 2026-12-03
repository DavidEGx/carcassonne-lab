import type {
  TournamentEdition,
  TournamentStructureNode,
} from "@carcassonne-lab/shared";

export function tournamentStructureBreadcrumbs(
  edition: Pick<TournamentEdition, "name" | "rootStructureId"> | null,
  path: TournamentStructureNode[],
) {
  const root = path[0];
  if (
    edition &&
    root?.id === edition.rootStructureId &&
    root.name === edition.name
  ) {
    return path.slice(1);
  }
  return path;
}

export function tournamentStructureTitle(node: TournamentStructureNode) {
  const match = node.navigationMode === "team_match" ? node.teamMatch : null;
  if (!match) return node.name;

  return `${match.team1Name} ${match.team1DuelWins}–${match.team2DuelWins} ${match.team2Name}`;
}

export function flattenTournamentStructureNavigation(
  nodes: TournamentStructureNode[],
): TournamentStructureNode[] {
  return nodes.flatMap((node) => {
    const children = flattenTournamentStructureNavigation(node.children);

    if (node.navigationMode === "flatten") return children;

    return [{ ...node, children }];
  });
}

export function findTournamentStructureNode(
  nodes: TournamentStructureNode[],
  id: number,
): TournamentStructureNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;

    const descendant = findTournamentStructureNode(node.children, id);
    if (descendant) return descendant;
  }

  return null;
}

export function findTournamentStructureNavigationPath(
  nodes: TournamentStructureNode[],
  id: number,
): TournamentStructureNode[] | null {
  for (const node of nodes) {
    if (node.id === id) {
      return node.navigationMode === "flatten" ? [] : [node];
    }

    const descendantPath = findTournamentStructureNavigationPath(
      node.children,
      id,
    );

    if (descendantPath) {
      return node.navigationMode === "flatten"
        ? descendantPath
        : [node, ...descendantPath];
    }
  }

  return null;
}
