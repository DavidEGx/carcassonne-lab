import Database from "better-sqlite3";
import { existsSync } from "node:fs";
import { link, mkdir, mkdtemp, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createCatalogService } from "../src/catalogService.js";
import { DEMO_DB_PATH, openCatalogDb } from "./connection.js";
import { migrate } from "./migrate.js";
import { createBetterSqliteCatalogDb } from "./sqliteCatalogDb.js";

const demoStack = "qYi23JJ8iRM8lPNCIAa5J1aYHpB8wecGP2n-W7lzGmH1pcl1htM1D1x";
const demoGame =
  "212122a023Z032a2121113a121L031L142a324b052b141J222K1313443c142J0511044Z334c06110321113412331711032r072Z02420423151K343203440523062Z0534373Z042s052H2622153K163H033404421253364J1352165H254J0152055H214b082Z054a032H066H063b0141133K025H044K035J474a024L036K056K0223145K074K252t275H024r043s0";
const rowanScore = 104;
const sageScore = 75;

export async function seedDemoCatalog(db: Database.Database) {
  migrate(db);

  db.exec(`
    INSERT INTO players (id, name) VALUES ('demo-rowan', 'Rowan'), ('demo-sage', 'Sage');

    INSERT INTO games (
      id, show, start_timestamp, end_timestamp, bga_metadata_fetched_at,
      bga_status, stack_string, game_string, version
    ) VALUES (
      1, 1, '2025-01-01T12:00:00Z', '2025-01-01T12:08:00Z',
      '2025-01-01T12:00:00Z', 'full_imported', '${demoStack}',
      '${demoGame}', 0
    );

    INSERT INTO game_players (
      id, game_id, player_id, player_order, player_color, bga_score, bga_rank
    ) VALUES
      (1, 1, 'demo-rowan', 1, 'red', ${rowanScore}, 1),
      (2, 1, 'demo-sage', 2, 'blue', ${sageScore}, 2);

    INSERT INTO tournaments (id, name) VALUES ('demo-cup', 'Demo Cup');
    INSERT INTO tournament_editions
      (id, tournament_id, name, start_date, finish_date, show)
    VALUES ('demo-cup-2025', 'demo-cup', '2025', '2025-01-01', '2025-01-01', 1);
    INSERT INTO tournament_structure (id, edition_id, name, parent_id, ord, show)
    VALUES (1, 'demo-cup-2025', 'Demo Cup', NULL, 1, 1),
           (2, 'demo-cup-2025', 'Final', 1, 1, 1);
    INSERT INTO tournament_games (id, tournament_structure_id, game_id)
    VALUES (1, 2, 1);
    INSERT INTO tournament_game_players (tournament_game_id, game_player_id, ord)
    VALUES (1, 1, 1), (1, 2, 2);
  `);

  await createCatalogService(
    createBetterSqliteCatalogDb(db),
  ).refreshTournamentNavigationCache();
}

function updateLegacyDemoReplay() {
  const db = new Database(DEMO_DB_PATH, { fileMustExist: true });
  try {
    db.transaction(() => {
      // Only replace the previous bundled replay at the generated demo path.
      const { changes } = db
        .prepare(
          `UPDATE games SET stack_string = ?, game_string = ?
           WHERE id = 1 AND bga_id IS NULL AND version = 0
             AND stack_string = 'XeOK8kI'
             AND game_string = '122121K112b1133131H11412212222L2'`,
        )
        .run(demoStack, demoGame);
      if (changes === 0) return;

      const updateScore = db.prepare(
        "UPDATE game_players SET bga_score = ? WHERE game_id = 1 AND player_id = ?",
      );
      updateScore.run(rowanScore, "demo-rowan");
      updateScore.run(sageScore, "demo-sage");
    })();
  } finally {
    db.close();
  }
}

async function createDemoDatabase() {
  if (existsSync(DEMO_DB_PATH)) {
    updateLegacyDemoReplay();
    return;
  }

  const dataDirectory = dirname(DEMO_DB_PATH);
  await mkdir(dataDirectory, { recursive: true });
  const temporaryDirectory = await mkdtemp(join(dataDirectory, "demo-"));
  const temporaryPath = join(temporaryDirectory, "demo.sqlite");
  const db = openCatalogDb({ path: ":memory:" });

  try {
    await seedDemoCatalog(db);
    await db.backup(temporaryPath);
    // Publish a complete database without replacing one created by another run.
    try {
      await link(temporaryPath, DEMO_DB_PATH);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  } finally {
    db.close();
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await createDemoDatabase();
  console.log(`Demo catalog ready at ${DEMO_DB_PATH}`);
}
