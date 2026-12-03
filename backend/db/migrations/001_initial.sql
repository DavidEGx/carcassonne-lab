CREATE TABLE IF NOT EXISTS players (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL,
  bga_id TEXT UNIQUE,
  bga_name TEXT,
  real_name TEXT,
  country TEXT
);
CREATE INDEX idx_players_name_nocase ON players(name COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY,
  show INTEGER NOT NULL DEFAULT 0,
  bga_id TEXT,
  start_timestamp TEXT NOT NULL,
  end_timestamp TEXT,
  conceded INTEGER,
  bga_is_ranked INTEGER,
  bga_normal_end INTEGER,
  bga_metadata_fetched_at TEXT NOT NULL,
  bga_full_fetched_at TEXT,
  bga_full_imported_at TEXT,
  bga_raw_path TEXT,
  bga_raw_sha256 TEXT,
  bga_status TEXT NOT NULL CHECK (
    bga_status IN (
      'metadata_only',
      'full_raw_archived',
      'full_imported',
      'rejected',
      'error'
    )
  ),
  stack_string TEXT,
  game_string TEXT,
  version INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_games_bga_id ON games(bga_id) WHERE bga_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_games_search ON games(show, start_timestamp, end_timestamp);

CREATE TABLE IF NOT EXISTS game_players (
  id INTEGER PRIMARY KEY,
  game_id INTEGER NOT NULL REFERENCES games(id),
  player_id TEXT NOT NULL REFERENCES players(id),
  player_order INTEGER NOT NULL,
  player_color TEXT,
  bga_score REAL,
  bga_rank REAL,
  bga_elo_before REAL,
  bga_elo_after REAL,
  bga_elo_delta REAL,
  bga_arena_before REAL,
  bga_arena_after REAL,
  bga_arena_delta REAL,
  UNIQUE (game_id, player_order)
);

CREATE INDEX IF NOT EXISTS idx_game_players_player_game ON game_players(player_id, game_id);

CREATE INDEX IF NOT EXISTS idx_game_players_game_elo
  ON game_players(game_id, bga_elo_after)
  WHERE bga_elo_after IS NOT NULL;

CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NULL,
  url TEXT NULL
);

CREATE TABLE IF NOT EXISTS tournament_editions (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id),
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  finish_date TEXT NOT NULL,
  show INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tournament_structure (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  edition_id TEXT NOT NULL,
  parent_id INTEGER NULL,
  ord INTEGER NOT NULL,
  show INTEGER NOT NULL DEFAULT 0,
  navigation_mode TEXT DEFAULT 'normal',

  UNIQUE (edition_id, id),

  FOREIGN KEY (parent_id) REFERENCES tournament_structure (id),
  FOREIGN KEY (edition_id) REFERENCES tournament_editions(id),
  FOREIGN KEY (edition_id, parent_id) REFERENCES tournament_structure(edition_id, id)
);
CREATE INDEX idx_tournament_structure_edition_parent
  ON tournament_structure(edition_id, parent_id, ord);
CREATE UNIQUE INDEX idx_tournament_structure_edition_id
  ON tournament_structure(edition_id) WHERE parent_id IS NULL;

CREATE TABLE IF NOT EXISTS tournament_games (
  id INTEGER PRIMARY KEY,
  tournament_structure_id INTEGER NOT NULL,
  game_id INTEGER NOT NULL,
  url TEXT NULL,
  FOREIGN KEY (tournament_structure_id) REFERENCES tournament_structure (id),
  FOREIGN KEY (game_id) REFERENCES games(id),

  UNIQUE (game_id)
);
CREATE INDEX idx_tournament_games_structure_id ON tournament_games(tournament_structure_id);

CREATE TABLE tournament_game_players (
  id INTEGER PRIMARY KEY,
  tournament_game_id INTEGER NOT NULL,
  game_player_id INTEGER NOT NULL,
  ord INTEGER NOT NULL,
  FOREIGN KEY (tournament_game_id) REFERENCES tournament_games(id),
  FOREIGN KEY (game_player_id) REFERENCES game_players(id),
  UNIQUE (tournament_game_id, game_player_id),
  UNIQUE (tournament_game_id, ord)
);
