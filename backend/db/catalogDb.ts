export type CatalogDbValue =
  ArrayBuffer | Uint8Array | bigint | boolean | Date | null | number | string;
export type CatalogDbParams = CatalogDbValue[] | Record<string, CatalogDbValue>;

export type CatalogDb = {
  all<T>(sql: string, params?: CatalogDbParams): Promise<T[]>;
  get<T>(sql: string, params?: CatalogDbParams): Promise<T | undefined>;
  run(sql: string, params?: CatalogDbParams): Promise<void>;
};

export function withSqlLogging(driver: string, db: CatalogDb): CatalogDb {
  if (!isDebugLogging()) return db;

  return {
    async all<T>(sql: string, params?: CatalogDbParams) {
      return logSqlQuery(driver, "all", sql, params, () =>
        db.all<T>(sql, params),
      );
    },
    async get<T>(sql: string, params?: CatalogDbParams) {
      return logSqlQuery(driver, "get", sql, params, () =>
        db.get<T>(sql, params),
      );
    },
    async run(sql: string, params?: CatalogDbParams) {
      return logSqlQuery(driver, "run", sql, params, () => db.run(sql, params));
    },
  };
}

async function logSqlQuery<T>(
  driver: string,
  method: "all" | "get" | "run",
  sql: string,
  params: CatalogDbParams | undefined,
  run: () => Promise<T>,
): Promise<T> {
  const startedAt = performance.now();

  try {
    const result = await run();
    console.debug(
      JSON.stringify({
        driver,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
        method,
        params: params || null,
        rowCount: rowCountFor(result),
        sql: normalizeSql(sql),
      }),
    );
    return result;
  } catch (error) {
    console.debug(
      JSON.stringify({
        driver,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
        error: error instanceof Error ? error.message : String(error),
        method,
        params: params || null,
        sql: normalizeSql(sql),
      }),
    );
    throw error;
  }
}

function isDebugLogging() {
  return process.env.LOG_LEVEL?.toLowerCase() === "debug";
}

function normalizeSql(sql: string) {
  return sql.replace(/\s+/g, " ").trim();
}

function rowCountFor(result: unknown) {
  return Array.isArray(result) ? result.length : result ? 1 : 0;
}
