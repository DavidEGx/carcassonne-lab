import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { BACKEND_ROOT } from "../runtimePaths.js";

export const DEMO_DB_PATH = resolve(BACKEND_ROOT, "data", "demo.sqlite");

export function resolveCatalogPath(path: string) {
  return path === ":memory:" ? path : resolve(BACKEND_ROOT, "..", path);
}

export type OpenCatalogDbOptions = {
  path?: string;
  readOnly?: boolean;
};

export function openCatalogDb(options: OpenCatalogDbOptions = {}) {
  const dbPath = resolveCatalogPath(
    options.path || process.env.CATALOG_DB_PATH || DEMO_DB_PATH,
  );
  const readOnly = options.readOnly ?? false;

  if (dbPath !== ":memory:" && !readOnly) {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath, {
    readonly: readOnly,
    fileMustExist: readOnly,
    timeout: 5000,
  });

  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");

  if (!readOnly) {
    db.pragma("journal_mode = WAL");
  }

  return db;
}
