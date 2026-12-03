ALTER TABLE tournament_games ADD COLUMN ord INTEGER NOT NULL DEFAULT 1 CHECK (ord >= 1);

-- Compare player sets independently of seating or tournament display order.
WITH player_sets AS (
  SELECT tg.id, tg.tournament_structure_id,
    (SELECT json_group_array(player_id) FROM (
      SELECT DISTINCT gp.player_id
      FROM game_players gp
      WHERE gp.game_id = tg.game_id
      ORDER BY gp.player_id
    )) AS players
  FROM tournament_games tg
), boundaries AS (
  SELECT id, tournament_structure_id,
    CASE WHEN players = lag(players) OVER (
      PARTITION BY tournament_structure_id ORDER BY id
    ) THEN 0 ELSE 1 END AS changed
  FROM player_sets
), orders AS (
  SELECT id, sum(changed) OVER (
    PARTITION BY tournament_structure_id ORDER BY id
    ROWS UNBOUNDED PRECEDING
  ) AS ord
  FROM boundaries
)
UPDATE tournament_games
SET ord = (SELECT ord FROM orders WHERE orders.id = tournament_games.id);

DROP INDEX idx_tournament_games_structure_id;
CREATE INDEX idx_tournament_games_structure_id
  ON tournament_games(tournament_structure_id, ord);
