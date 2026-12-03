ALTER TABLE tournament_structure ADD COLUMN team1_name TEXT;
ALTER TABLE tournament_structure ADD COLUMN team2_name TEXT;
ALTER TABLE tournament_structure ADD COLUMN team1_duel_wins INTEGER CHECK (
  team1_duel_wins IS NULL OR (typeof(team1_duel_wins) = 'integer' AND team1_duel_wins >= 0)
);
ALTER TABLE tournament_structure ADD COLUMN team2_duel_wins INTEGER CHECK (
  team2_duel_wins IS NULL OR (typeof(team2_duel_wins) = 'integer' AND team2_duel_wins >= 0)
);
