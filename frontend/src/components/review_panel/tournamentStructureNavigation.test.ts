import { describe, expect, test } from "vitest";
import type { TournamentStructureNode } from "@carcassonne-lab/shared";
import {
  findTournamentStructureNode,
  findTournamentStructureNavigationPath,
  flattenTournamentStructureNavigation,
  tournamentStructureBreadcrumbs,
  tournamentStructureTitle,
} from "./tournamentStructureNavigation";

describe("flattenTournamentStructureNavigation", () => {
  test("promotes the children of flattened nodes", () => {
    const nodes = [
      structureNode(1, "Root", "flatten", [
        structureNode(2, "Elite"),
        structureNode(3, "Second"),
      ]),
    ];

    expect(flattenTournamentStructureNavigation(nodes)).toEqual([
      structureNode(2, "Elite"),
      structureNode(3, "Second"),
    ]);
  });

  test("flattens nested navigation-only nodes without removing descendants", () => {
    const nodes = [
      structureNode(1, "Competition", "normal", [
        structureNode(2, "Navigation group", "flatten", [
          structureNode(3, "Final"),
        ]),
      ]),
    ];

    expect(flattenTournamentStructureNavigation(nodes)).toEqual([
      structureNode(1, "Competition", "normal", [structureNode(3, "Final")]),
    ]);
  });

  test("finds a nested structure node by ID", () => {
    const final = structureNode(3, "Final");
    const nodes = [
      structureNode(1, "Competition", "normal", [
        structureNode(2, "Knockouts", "normal", [final]),
      ]),
    ];

    expect(findTournamentStructureNode(nodes, 3)).toBe(final);
    expect(findTournamentStructureNode(nodes, 99)).toBeNull();
  });

  test("keeps a team match under its round and shows its official score", () => {
    const match: TournamentStructureNode = {
      ...structureNode(3, "Germany vs France", "team_match"),
      gameCount: 2,
      duelCount: 1,
      teamMatch: {
        team1Name: "Germany",
        team2Name: "France",
        team1DuelWins: 0,
        team2DuelWins: 5,
      },
    };
    const round = structureNode(2, "Round 1", "normal", [match]);
    const nodes = [structureNode(1, "Root", "flatten", [round])];

    expect(flattenTournamentStructureNavigation(nodes)).toEqual([round]);
    expect(findTournamentStructureNavigationPath(nodes, 3)).toEqual([
      round,
      match,
    ]);
    expect(tournamentStructureTitle(match)).toBe("Germany 0–5 France");
    expect(tournamentStructureTitle(round)).toBe("Round 1");
    expect(tournamentStructureTitle({ ...match, teamMatch: undefined })).toBe(
      "Germany vs France",
    );
  });

  test("finds the visible path to a nested structure node", () => {
    const round = structureNode(3, "J01");
    const division = structureNode(2, "Elite", "normal", [round]);
    const nodes = [structureNode(1, "Root", "flatten", [division])];

    expect(findTournamentStructureNavigationPath(nodes, 3)).toEqual([
      division,
      round,
    ]);
    expect(findTournamentStructureNavigationPath(nodes, 99)).toBeNull();
  });
});

test("omits a duplicate edition root from the trail and keeps named stages", () => {
  const edition = { name: "2026", rootStructureId: 1 };
  const root = structureNode(1, "2026");
  const round = structureNode(2, "Round 3");
  const match = structureNode(3, "Latvia vs Italy", "team_match");

  expect(tournamentStructureBreadcrumbs(edition, [root, round, match])).toEqual(
    [round, match],
  );
  expect(tournamentStructureBreadcrumbs(edition, [root])).toEqual([]);
  const yearStage = structureNode(4, "2026");
  expect(tournamentStructureBreadcrumbs(edition, [yearStage, match])).toEqual([
    yearStage,
    match,
  ]);
  const namedRoot = { ...root, name: "Group stage" };
  expect(tournamentStructureBreadcrumbs(edition, [namedRoot, match])).toEqual([
    namedRoot,
    match,
  ]);
});

function structureNode(
  id: number,
  name: string,
  navigationMode: TournamentStructureNode["navigationMode"] = "normal",
  children: TournamentStructureNode[] = [],
): TournamentStructureNode {
  return {
    id,
    name,
    navigationMode,
    gameCount: 0,
    duelCount: 0,
    children,
  };
}
