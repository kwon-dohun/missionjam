CREATE TABLE IF NOT EXISTS auth_user(
 id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 email_verified boolean NOT NULL DEFAULT false, image text,
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_session(
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES auth_user ON DELETE CASCADE,
 token text UNIQUE NOT NULL, expires_at timestamptz NOT NULL, ip_address text, user_agent text,
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_user ON auth_session(user_id);
CREATE TABLE IF NOT EXISTS auth_account(
 id text PRIMARY KEY, user_id text NOT NULL REFERENCES auth_user ON DELETE CASCADE,
 account_id text NOT NULL, provider_id text NOT NULL, password text,
 access_token text, refresh_token text, id_token text, scope text,
 access_token_expires_at timestamptz, refresh_token_expires_at timestamptz,
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
 UNIQUE(provider_id,account_id)
);
CREATE INDEX IF NOT EXISTS accounts_by_user ON auth_account(user_id);
CREATE TABLE IF NOT EXISTS auth_verification(
 id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS verification_lookup ON auth_verification(identifier);
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS github text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS favorites text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS photo text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE entries ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE entries ADD COLUMN IF NOT EXISTS prompt text NOT NULL DEFAULT '';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS publish_prompt boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS revisions(
 id bigint generated always as identity PRIMARY KEY, entry_id uuid NOT NULL REFERENCES entries,
 title text NOT NULL, description text NOT NULL, modified_at timestamptz NOT NULL
);
CREATE OR REPLACE FUNCTION log_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO revisions(entry_id,title,description,modified_at)
 VALUES(NEW.id,NEW.title,NEW.description,NEW.updated_at);
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER entry_history AFTER INSERT OR UPDATE ON entries
 FOR EACH ROW EXECUTE FUNCTION log_revision();

CREATE OR REPLACE FUNCTION ensure_open() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE slot_start timestamptz;
BEGIN
 slot_start := CASE WHEN TG_OP='DELETE' THEN OLD.round_start ELSE NEW.round_start END;
 IF TG_OP='UPDATE' AND OLD.round_start <> NEW.round_start THEN
   RAISE EXCEPTION 'Cannot move entries across rounds';
 END IF;
 IF NOT (slot_start <= statement_timestamp() AND statement_timestamp() < slot_start + interval '8 hours') THEN
   RAISE EXCEPTION 'Round closed';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER entry_window BEFORE INSERT OR UPDATE OR DELETE ON entries
 FOR EACH ROW EXECUTE FUNCTION ensure_open();
CREATE OR REPLACE TRIGGER vote_window BEFORE INSERT OR UPDATE OR DELETE ON votes
 FOR EACH ROW EXECUTE FUNCTION ensure_open();

CREATE OR REPLACE VIEW standings AS
 SELECT *,CASE WHEN participants>=5 AND votes>=3 AND place<=3 THEN place END AS medal
 FROM (SELECT *,count(*) OVER (PARTITION BY round_start)::int AS participants
       FROM leaderboard) scores
 WHERE round_start + interval '8 hours' <= statement_timestamp();
