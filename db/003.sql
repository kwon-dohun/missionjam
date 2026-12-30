CREATE TABLE IF NOT EXISTS comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 entry_id uuid NOT NULL REFERENCES entries,
 author text NOT NULL REFERENCES profiles,
 body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 500),
 posted_at timestamptz NOT NULL DEFAULT now(),
 parent uuid,
 UNIQUE(entry_id,id),
 FOREIGN KEY(entry_id,parent) REFERENCES comments(entry_id,id)
);
CREATE TABLE IF NOT EXISTS chat (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 round_start timestamptz NOT NULL REFERENCES rounds,
 author text NOT NULL REFERENCES profiles,
 body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 250),
 posted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_history ON chat(round_start,posted_at);
CREATE OR REPLACE TRIGGER chat_window BEFORE INSERT OR UPDATE ON chat
 FOR EACH ROW EXECUTE FUNCTION ensure_open();
CREATE TABLE IF NOT EXISTS bookmarks (
 owner_id text NOT NULL REFERENCES profiles,
 entry_id uuid NOT NULL REFERENCES entries,
 saved_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,entry_id)
);
