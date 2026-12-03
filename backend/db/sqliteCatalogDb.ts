import { type Database as DatabaseType } from "better-sqlite3";
import {
  type CatalogDb,
  type CatalogDbParams,
  withSqlLogging,
} from "./catalogDb.js";
import { openCatalogDb } from "./connection.js";

export function createBetterSqliteCatalogDb(db: DatabaseType): CatalogDb {
  return withSqlLogging("sqlite", {
    async all<T>(sql: string, params?: CatalogDbParams) {
      return runPrepared<T[]>(db, sql, params, "all");
    },
    async get<T>(sql: string, params?: CatalogDbParams) {
      return runPrepared<T | undefined>(db, sql, params, "get");
    },
    async run(sql: string, params?: CatalogDbParams) {
      const statement = db.prepare(sql);
      if (params === undefined) {
        statement.run();
      } else if (Array.isArray(params)) {
        statement.run(...params);
      } else {
        statement.run(params);
      }
    },
  });
}

export function createRuntimeSqliteCatalogDb({ readOnly = true } = {}) {
  return createBetterSqliteCatalogDb(openCatalogDb({ readOnly }));
}

function runPrepared<T>(
  db: DatabaseType,
  sql: string,
  params: CatalogDbParams | undefined,
  method: "all" | "get",
) {
  const statement = db.prepare(sql);
  if (params === undefined) return statement[method]() as T;

  return Array.isArray(params)
    ? (statement[method](...params) as T)
    : (statement[method](params) as T);
}
