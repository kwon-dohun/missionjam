CREATE TABLE IF NOT EXISTS profiles (
  id text PRIMARY KEY,
  nickname text NOT NULL CHECK (length(trim(nickname)) BETWEEN 1 AND 40)
);

CREATE TABLE IF NOT EXISTS rounds (
  starts_at timestamptz PRIMARY KEY,
  title text NOT NULL,
  art text NOT NULL CHECK (art IN ('plane','plant','ramen')),
  CHECK (date_bin('8 hours',starts_at,'2026-01-01 06:00+09'::timestamptz) = starts_at)
);

CREATE TABLE IF NOT EXISTS entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_start timestamptz NOT NULL REFERENCES rounds,
  creator text NOT NULL REFERENCES profiles,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  asset text NOT NULL,
  tools text[] NOT NULL DEFAULT '{}',
  UNIQUE (round_start,creator),
  UNIQUE (round_start,id,creator)
);

-- Three unique slots per voter keep the cap valid under concurrent writes.
CREATE TABLE IF NOT EXISTS votes (
  round_start timestamptz NOT NULL,
  voter text NOT NULL REFERENCES profiles,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 3),
  entry_id uuid NOT NULL,
  creator text NOT NULL CHECK (creator <> voter),
  FOREIGN KEY (round_start,entry_id,creator) REFERENCES entries(round_start,id,creator),
  PRIMARY KEY(round_start,voter,slot),
  UNIQUE(round_start,voter,entry_id)
);

CREATE OR REPLACE VIEW leaderboard AS
WITH totals AS (
  SELECT e.round_start,e.id,count(v.voter)::int AS votes
  FROM entries e LEFT JOIN votes v ON v.round_start=e.round_start AND v.entry_id=e.id
  GROUP BY e.id,e.round_start
)
SELECT *,rank() OVER (PARTITION BY round_start ORDER BY votes DESC)::int AS place
FROM totals;

