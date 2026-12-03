import Database from "better-sqlite3";
import { afterEach, expect, test } from "vitest";
import { migrationSql } from "./migrationFiles.ts";

const dbs: Database.Database[] = [];
afterEach(() => {
  for (const db of dbs.splice(0)) db.close();
});

function fixture() {
  const db = new Database(":memory:");
  dbs.push(db);
  db.exec(migrationSql("001_initial.sql"));
  db.exec(`
    INSERT INTO tournaments (id, name) VALUES ('t', 'Tournament');
    INSERT INTO tournament_editions (id, tournament_id, name, start_date, finish_date)
      VALUES ('e', 't', 'Edition', '2026-01-01', '2026-12-31');
    INSERT INTO tournament_structure (id, name, edition_id, parent_id, ord)
      VALUES (1, 'Root', 'e', NULL, 1), (2, 'Round', 'e', 1, 1);
    INSERT INTO players (id, name) VALUES ('a', 'A'), ('b', 'B'), ('c', 'C');
  `);
  const pairings = [
    ["a", "b"],
    ["b", "a"],
    ["a", "c"],
    ["a", "b"],
    ["b", "a"],
  ];
  pairings.forEach((players, index) => {
    // Game IDs deliberately run in the opposite order to tournament game IDs.
    const id = 100 - index;
    db.prepare(
      `INSERT INTO games (id, start_timestamp, bga_metadata_fetched_at, bga_status)
      VALUES (?, '2026-01-01', '2026-01-01', 'metadata_only')`,
    ).run(id);
    players.forEach((player, order) => {
      db.prepare(
        "INSERT INTO game_players (game_id, player_id, player_order) VALUES (?, ?, ?)",
      ).run(id, player, order);
    });
  });
  return db;
}

test("migration groups only consecutive player sets and resets for each structure", () => {
  const db = fixture();
  db.exec(`INSERT INTO tournament_games (id, tournament_structure_id, game_id)
    VALUES (1, 1, 100), (2, 1, 99), (3, 1, 98), (4, 1, 97), (5, 2, 96)`);
  db.exec(migrationSql("004_tournament_game_order.sql"));
  expect(
    db.prepare("SELECT ord FROM tournament_games ORDER BY id").all(),
  ).toEqual([1, 1, 2, 3, 1].map((ord) => ({ ord })));
  expect(
    db.prepare("PRAGMA index_info('idx_tournament_games_structure_id')").all(),
  ).toMatchObject([{ name: "tournament_structure_id" }, { name: "ord" }]);
});
