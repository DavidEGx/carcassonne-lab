import { describe, expect, test } from "vitest";
import {
  createCatalogPanelState,
  loadCatalogPanelState,
  saveCatalogPanelState,
} from "./catalogPanelState";

describe("catalog panel state", () => {
  test("restores search filters and pagination within the browser tab", () => {
    const storage = createMemoryStorage();
    const state = createCatalogPanelState();
    state.gameSearch.query.players = [{ id: "player-alice", name: "Alice" }];
    state.gameSearch.query.minElo = 350;
    state.gameSearch.submittedQuery = { ...state.gameSearch.query };
    state.gameSearch.page = 3;
    state.gameSearch.pageSize = 25;
    state.gameSearch.total = 68;
    state.gameSearch.status = "success";

    saveCatalogPanelState(state, storage);

    expect(loadCatalogPanelState(storage).gameSearch).toEqual(state.gameSearch);
  });

  test("retries a search that was interrupted while navigating", () => {
    const storage = createMemoryStorage();
    const state = createCatalogPanelState();
    state.gameSearch.query.players = [{ id: "player-bob", name: "Bob" }];
    state.gameSearch.status = "loading";

    saveCatalogPanelState(state, storage);

    expect(loadCatalogPanelState(storage).gameSearch.status).toBe("idle");
    expect(loadCatalogPanelState(storage).gameSearch.query.players).toEqual([
      { id: "player-bob", name: "Bob" },
    ]);
  });

  test("falls back safely when stored data is invalid", () => {
    const storage = createMemoryStorage();
    storage.setItem("catalog-panel-state-v2", "not json");

    expect(loadCatalogPanelState(storage)).toEqual(createCatalogPanelState());
  });
});

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}
