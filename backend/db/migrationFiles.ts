import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const dbDir = dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = resolve(dbDir, "migrations");

export function migrationFileNames() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort();
}

export function migrationSql(migration: string) {
  return readFileSync(join(MIGRATIONS_DIR, migration), "utf8");
}
