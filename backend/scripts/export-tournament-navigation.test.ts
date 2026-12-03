import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, test } from "vitest";
import { exportTournamentNavigation } from "./export-tournament-navigation";

describe("exportTournamentNavigation", () => {
  const temporaryDirectories: string[] = [];

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("exports the cached navigation as deterministic JSON", async () => {
    const directory = mkdtempSync(join(tmpdir(), "navigation-export-"));
    temporaryDirectories.push(directory);
    const sourcePath = join(directory, "serving.sqlite");
    const outputPath = join(directory, "generated", "navigation.json");
    const navigation = {
      tournaments: [
        {
          editions: [{ id: "2026" }, { id: "2025" }],
          id: "worlds",
        },
      ],
    };
    const db = new Database(sourcePath);
    db.exec(`
      CREATE TABLE cache (
        type TEXT PRIMARY KEY,
        data TEXT NOT NULL CHECK (json_valid(data))
      )
    `);
    db.prepare("INSERT INTO cache (type, data) VALUES (?, ?)").run(
      "tournament-navigation:v1",
      JSON.stringify(navigation),
    );
    db.close();

    const result = await exportTournamentNavigation(sourcePath, outputPath);

    expect(JSON.parse(readFileSync(outputPath, "utf8"))).toEqual(navigation);
    expect(result).toEqual({
      bytes: Buffer.byteLength(`${JSON.stringify(navigation)}\n`),
      editions: 2,
      tournaments: 1,
    });
  });
});
