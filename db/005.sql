ALTER TABLE rounds ADD COLUMN IF NOT EXISTS formats text[] NOT NULL DEFAULT ARRAY['image','video','web']
 CHECK(cardinality(formats)>0 AND formats <@ ARRAY['image','video','web']);
ALTER TABLE schedule_log ADD COLUMN IF NOT EXISTS formats text[];
ALTER TABLE entries ADD COLUMN IF NOT EXISTS format text NOT NULL DEFAULT 'image';
ALTER TABLE entries ADD COLUMN IF NOT EXISTS source_url text NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION check_format() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM rounds WHERE starts_at=NEW.round_start AND NEW.format=ANY(formats)) THEN
  RAISE EXCEPTION 'Unsupported entry format';
 END IF;
 IF NEW.format='image' AND NEW.asset NOT LIKE 'data:image/webp;base64,%' THEN
  RAISE EXCEPTION 'Missing cover';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER enforce_format BEFORE INSERT OR UPDATE ON entries
 FOR EACH ROW EXECUTE FUNCTION check_format();
