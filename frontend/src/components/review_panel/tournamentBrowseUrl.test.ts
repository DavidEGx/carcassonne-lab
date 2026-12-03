import { describe, expect, test } from "vitest";
import {
  getTournamentBrowseSearch,
  readRememberedTournamentBrowseLocation,
  readTournamentBrowseLocation,
  rememberTournamentBrowseLocation,
} from "./tournamentBrowseUrl";

describe("tournament browse URLs", () => {
  test("reads a complete tournament location", () => {
    expect(
      readTournamentBrowseLocation(
        "?panel=tournaments&tournament=worlds&edition=2026&stage=42",
      ),
    ).toEqual({
      tournamentId: "worlds",
      editionId: "2026",
      stageId: 42,
    });
  });

  test("requires each parent before reading a descendant", () => {
    expect(
      readTournamentBrowseLocation("?panel=tournaments&edition=2026&stage=42"),
    ).toEqual({
      tournamentId: undefined,
      editionId: undefined,
      stageId: undefined,
    });
  });

  test("returns null when the tournament panel is not in the URL", () => {
    expect(readTournamentBrowseLocation("?players=Alice%2CBob")).toBeNull();
  });

  test("updates tournament state while preserving game parameters", () => {
    expect(
      getTournamentBrowseSearch("?players=Alice%2CBob&colors=red%2Cblue", {
        tournamentId: "worlds",
        editionId: "2026",
        stageId: 42,
      }),
    ).toBe(
      "?players=Alice%2CBob&colors=red%2Cblue&panel=tournaments&tournament=worlds&edition=2026&stage=42",
    );
  });

  test("clears only tournament parameters when leaving the panel", () => {
    expect(
      getTournamentBrowseSearch(
        "?players=Alice%2CBob&panel=tournaments&tournament=worlds&edition=2026&stage=42",
        null,
      ),
    ).toBe("?players=Alice%2CBob");
  });

  test("remembers the last complete tournament location for this tab", () => {
    const storage = createMemoryStorage();

    rememberTournamentBrowseLocation(
      { tournamentId: "worlds", editionId: "2026", stageId: 42 },
      storage,
    );

    expect(readRememberedTournamentBrowseLocation(storage)).toEqual({
      tournamentId: "worlds",
      editionId: "2026",
      stageId: 42,
    });
  });

  test("ignores remembered descendants without their parents", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      "tournament-browse-location-v1",
      JSON.stringify({
        version: 1,
        location: { editionId: "2026", stageId: 42 },
      }),
    );

    expect(readRememberedTournamentBrowseLocation(storage)).toEqual({
      tournamentId: undefined,
      editionId: undefined,
      stageId: undefined,
    });
  });
});

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}
