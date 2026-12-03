CREATE TABLE cache (
  type TEXT PRIMARY KEY,
  data TEXT NOT NULL CHECK (json_valid(data))
);
