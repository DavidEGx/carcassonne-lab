import { createCatalogService } from "../src/catalogService.js";
import { openCatalogDb } from "./connection.js";
import { createBetterSqliteCatalogDb } from "./sqliteCatalogDb.js";

export async function refreshRuntimeTournamentNavigationCache() {
  const sqliteDb = openCatalogDb();

  try {
    const catalogDb = createBetterSqliteCatalogDb(sqliteDb);
    const navigation =
      await createCatalogService(catalogDb).refreshTournamentNavigationCache();

    // Keep the navigation cache in the database file for offline exports.
    sqliteDb.pragma("wal_checkpoint(TRUNCATE)");

    return {
      editions: navigation.tournaments.reduce(
        (total, tournament) => total + tournament.editions.length,
        0,
      ),
      tournaments: navigation.tournaments.length,
    };
  } finally {
    sqliteDb.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const result = await refreshRuntimeTournamentNavigationCache();
    console.log(
      `Tournament navigation cache refreshed: ${result.tournaments} tournaments, ${result.editions} editions`,
    );
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}
