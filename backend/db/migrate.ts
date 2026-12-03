import { type Database as DatabaseType } from "better-sqlite3";
import {
  MIGRATIONS_DIR,
  migrationFileNames,
  migrationSql,
} from "./migrationFiles.js";

type MigrationRow = {
  id: string;
};

type MigrationResult = {
  applied: number;
  database: string;
  known: number;
};

export function migrate(db: DatabaseType) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const applied = new Set(
    db
      .prepare("SELECT id FROM schema_migrations")
      .all()
      .map((row) => (row as MigrationRow).id),
  );

  const migrations = migrationFileNames();

  const insertMigration = db.prepare(
    "INSERT INTO schema_migrations (id) VALUES (?)",
  );
  let appliedCount = 0;

  for (const migration of migrations) {
    if (applied.has(migration)) continue;

    const sql = migrationSql(migration);
    db.exec("BEGIN");
    try {
      db.exec(sql);
      insertMigration.run(migration);
      db.exec("COMMIT");
      appliedCount += 1;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  return appliedCount;
}

export async function migrateRuntime(): Promise<MigrationResult> {
  const { openCatalogDb } = await import("./connection.js");
  const db = openCatalogDb();
  try {
    const applied = migrate(db);
    return {
      applied,
      database: db.name,
      known: migrationFileNames().length,
    };
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const result = await migrateRuntime();
    console.log(`Applied migrations from ${MIGRATIONS_DIR}`);
    console.log(`Database ready at ${result.database}`);
    console.log(`Applied migrations: ${result.applied}`);
    console.log(`Known migrations: ${result.known}`);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
}
