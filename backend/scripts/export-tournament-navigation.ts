import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { openCatalogDb } from "../db/connection.js";
import { seedDemoCatalog } from "../db/demoCatalog.js";
import { createBetterSqliteCatalogDb } from "../db/sqliteCatalogDb.js";
import { BACKEND_ROOT } from "../runtimePaths.js";
import { createCatalogService } from "../src/catalogService.js";

export const TOURNAMENT_NAVIGATION_OUTPUT_PATH = resolve(
  BACKEND_ROOT,
  "../frontend/generated/tournament-navigation.json",
);

export async function exportTournamentNavigation(
  sourcePath = process.env.TOURNAMENT_NAVIGATION_DB_PATH,
  outputPath = TOURNAMENT_NAVIGATION_OUTPUT_PATH,
) {
  const sqliteDb = openCatalogDb(
    sourcePath ? { path: sourcePath, readOnly: true } : { path: ":memory:" },
  );

  try {
    if (!sourcePath) await seedDemoCatalog(sqliteDb);
    const navigation = await createCatalogService(
      createBetterSqliteCatalogDb(sqliteDb),
    ).getTournamentNavigation();
    const serialized = `${JSON.stringify(navigation)}\n`;
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, serialized, "utf8");

    return {
      bytes: Buffer.byteLength(serialized),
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

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  try {
    const result = await exportTournamentNavigation();
    console.log(
      `Exported tournament navigation with ${result.tournaments} tournaments ` +
        `and ${result.editions} editions (${result.bytes} bytes)`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
