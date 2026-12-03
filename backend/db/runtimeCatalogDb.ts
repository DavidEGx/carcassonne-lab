import type { CatalogDb } from "./catalogDb.js";
import { createRuntimeSqliteCatalogDb } from "./sqliteCatalogDb.js";

export async function createRuntimeCatalogDb({
  readOnly = true,
} = {}): Promise<CatalogDb> {
  return createRuntimeSqliteCatalogDb({ readOnly });
}
