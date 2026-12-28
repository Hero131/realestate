-- Phase 8: Public map_url on properties + lazy property code assignment on publish

-- ============================================================
-- 1. PUBLIC MAP LINK
-- ============================================================

ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS map_url text;

-- property_private.map_url stays in the DB untouched (UI will stop using it).
-- anon already has SELECT on public.properties via properties_select_published_public.

-- ============================================================
-- 2. LAZY PROPERTY CODE (drafts have no code; never burn numbers)
-- ============================================================

ALTER TABLE public.properties
ALTER COLUMN code DROP NOT NULL;

-- Keep unique index properties_broker_code_unique on (broker_id, code).
-- In PostgreSQL, multiple NULL values are distinct in a UNIQUE index, so drafts coexist cleanly.

CREATE OR REPLACE FUNCTION private.assign_property_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seq integer;
BEGIN
  -- Never reassign or clear an existing code
  IF TG_OP = 'UPDATE' AND OLD.code IS NOT NULL THEN
    NEW.code := OLD.code;
    RETURN NEW;
  END IF;

  -- Only assign a code when published and no code exists yet
  IF NEW.status = 'published' AND NEW.code IS NULL THEN
    UPDATE public.brokers
    SET property_seq = property_seq + 1
    WHERE id = NEW.broker_id
    RETURNING property_seq INTO v_seq;

    IF v_seq IS NULL THEN
      RAISE EXCEPTION 'Broker % does not exist', NEW.broker_id;
    END IF;

    NEW.code := private.format_property_code(v_seq);
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.assign_property_code() FROM PUBLIC;

DROP TRIGGER IF EXISTS properties_assign_code ON public.properties;
CREATE TRIGGER properties_assign_code
BEFORE INSERT OR UPDATE OF status ON public.properties
FOR EACH ROW
EXECUTE FUNCTION private.assign_property_code();

-- Existing rows keep their codes as-is.

-- ============================================================
-- 3. SYNC brokers.property_seq TO HIGHEST EXISTING CODE NUMBER
-- ============================================================
-- Closes any gap left by deleted/test records (e.g. Broker One P006 -> seq back to 5).

UPDATE public.brokers b
SET property_seq = COALESCE((
  SELECT MAX(substring(p.code FROM 2)::integer)
  FROM public.properties p
  WHERE p.broker_id = b.id
    AND p.code ~ '^P[0-9]+$'
), 0);
