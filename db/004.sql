ALTER TABLE rounds ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0;
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS activity bigint NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS inbox_seen timestamptz;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS alerts text[] NOT NULL DEFAULT ARRAY['round','deadline','result','comment'];

CREATE TABLE IF NOT EXISTS blocks(
 owner_id text NOT NULL REFERENCES profiles,
 target text NOT NULL REFERENCES profiles CHECK (target<>owner_id),
 PRIMARY KEY(owner_id,target)
);
CREATE TABLE IF NOT EXISTS suggestions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), author text NOT NULL REFERENCES profiles,
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 3 AND 100),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS suggestion_id uuid REFERENCES suggestions;
CREATE UNIQUE INDEX IF NOT EXISTS unique_suggestion ON rounds(suggestion_id);
CREATE TABLE IF NOT EXISTS reports(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reporter text NOT NULL REFERENCES profiles,
 kind text NOT NULL CHECK(kind IN ('entry','comment','chat')),
 target uuid NOT NULL, reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 500),
 snapshot text NOT NULL, reported_at timestamptz NOT NULL DEFAULT now(),
 reviewer text REFERENCES profiles, reviewed_at timestamptz, decision text,
 UNIQUE(reporter,kind,target)
);
CREATE TABLE IF NOT EXISTS schedule_log(
 id bigint generated always as identity PRIMARY KEY,
 editor text NOT NULL REFERENCES profiles, starts_at timestamptz NOT NULL,
 title text NOT NULL, art text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION bump_activity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE changed timestamptz;
BEGIN
 IF TG_TABLE_NAME='comments' THEN
   SELECT round_start INTO changed FROM entries WHERE id=NEW.entry_id;
 ELSIF TG_OP='DELETE' THEN changed=OLD.round_start;
 ELSE changed=NEW.round_start;
 END IF;
 UPDATE rounds SET activity=activity+1 WHERE starts_at=changed;
 RETURN NULL;
END $$;
CREATE OR REPLACE TRIGGER changed_entry AFTER INSERT OR UPDATE OR DELETE ON entries FOR EACH ROW EXECUTE FUNCTION bump_activity();
CREATE OR REPLACE TRIGGER changed_vote AFTER INSERT OR DELETE ON votes FOR EACH ROW EXECUTE FUNCTION bump_activity();
CREATE OR REPLACE TRIGGER changed_chat AFTER INSERT ON chat FOR EACH ROW EXECUTE FUNCTION bump_activity();
CREATE OR REPLACE TRIGGER changed_comment AFTER INSERT ON comments FOR EACH ROW EXECUTE FUNCTION bump_activity();
