import { buildApp } from "./app.js";
import { createRuntimeCatalogDb } from "../db/runtimeCatalogDb.js";
import { createCatalogService } from "./catalogService.js";

const catalogDb = await createRuntimeCatalogDb();
const app = await buildApp(createCatalogService(catalogDb));
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || "0.0.0.0";

try {
  await app.listen({ host, port });
  console.log(`Catalog API listening at http://${host}:${port}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
