-- Phase 7: ERP database foundation (property codes, stock availability, video URLs, private admin data)

-- ============================================================
-- 1. PROPERTY CODE (never reused per broker)
-- ============================================================

ALTER TABLE public.brokers
ADD COLUMN IF NOT EXISTS property_seq integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brokers_property_seq_non_negative'
  ) THEN
    ALTER TABLE public.brokers
    ADD CONSTRAINT brokers_property_seq_non_negative CHECK (property_seq >= 0);
  END IF;
END $$;

ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS code text;

CREATE UNIQUE INDEX IF NOT EXISTS properties_broker_code_unique
ON public.properties (broker_id, code);

CREATE OR REPLACE FUNCTION private.format_property_code(n integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN n < 1000 THEN 'P' || pg_catalog.lpad(n::text, 3, '0')
    ELSE 'P' || n::text
  END;
$$;

CREATE OR REPLACE FUNCTION private.assign_property_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seq integer;
BEGIN
  UPDATE public.brokers
  SET property_seq = property_seq + 1
  WHERE id = NEW.broker_id
  RETURNING property_seq INTO v_seq;

  IF v_seq IS NULL THEN
    RAISE EXCEPTION 'Broker % does not exist', NEW.broker_id;
  END IF;

  NEW.code := private.format_property_code(v_seq);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.format_property_code(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assign_property_code() FROM PUBLIC;

DROP TRIGGER IF EXISTS properties_assign_code ON public.properties;
CREATE TRIGGER properties_assign_code
BEFORE INSERT ON public.properties
FOR EACH ROW
EXECUTE FUNCTION private.assign_property_code();

-- Backfill existing properties per broker ordered by created_at ASC (tie-broken by id ASC)
WITH numbered AS (
  SELECT
    id,
    broker_id,
    ROW_NUMBER() OVER (
      PARTITION BY broker_id
      ORDER BY created_at ASC, id ASC
    )::integer AS rn
  FROM public.properties
)
UPDATE public.properties p
SET code = private.format_property_code(n.rn)
FROM numbered n
WHERE p.id = n.id
  AND (p.code IS NULL OR length(trim(p.code)) = 0);

UPDATE public.brokers b
SET property_seq = GREATEST(
  b.property_seq,
  COALESCE((
    SELECT COUNT(*)::integer
    FROM public.properties p
    WHERE p.broker_id = b.id
  ), 0)
);

ALTER TABLE public.properties
ALTER COLUMN code SET NOT NULL;

-- ============================================================
-- 2. STOCK (availability separate from publish status)
-- ============================================================

ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS availability text NOT NULL DEFAULT 'in_stock';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'properties_availability_valid'
  ) THEN
    ALTER TABLE public.properties
    ADD CONSTRAINT properties_availability_valid
    CHECK (availability IN ('in_stock', 'sold'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION private.clear_featured_when_sold()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.availability = 'sold' THEN
    NEW.featured_rank := NULL;
    NEW.is_featured := false;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.clear_featured_when_sold() FROM PUBLIC;

DROP TRIGGER IF EXISTS properties_clear_featured_when_sold ON public.properties;
CREATE TRIGGER properties_clear_featured_when_sold
BEFORE UPDATE ON public.properties
FOR EACH ROW
EXECUTE FUNCTION private.clear_featured_when_sold();

-- ============================================================
-- 3. VIDEO URLS (publicly readable; keep property_seq/auth_user_id private)
-- ============================================================

ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS video_url text;

ALTER TABLE public.brokers
ADD COLUMN IF NOT EXISTS youtube_url text;

GRANT SELECT (youtube_url) ON public.brokers TO anon;

-- ============================================================
-- 4. PRIVATE ADMIN DATA (never readable by anon)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.property_private (
  property_id uuid PRIMARY KEY REFERENCES public.properties (id) ON DELETE CASCADE,
  broker_id uuid NOT NULL REFERENCES public.brokers (id) ON DELETE CASCADE,
  owner_name text,
  owner_phone text,
  owner_alt_phone text,
  exact_address text,
  map_url text,
  notes text,
  expected_price bigint,
  commission_type text NOT NULL DEFAULT 'percent',
  commission_value numeric(12, 2),
  sold_price bigint,
  buyer_name text,
  sold_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT property_private_commission_type_valid
    CHECK (commission_type IN ('percent', 'amount'))
);

CREATE INDEX IF NOT EXISTS property_private_broker_id_idx
ON public.property_private (broker_id);

DROP TRIGGER IF EXISTS property_private_set_updated_at ON public.property_private;
CREATE TRIGGER property_private_set_updated_at
BEFORE UPDATE ON public.property_private
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS property_private_sync_broker_id ON public.property_private;
CREATE TRIGGER property_private_sync_broker_id
BEFORE INSERT OR UPDATE OF property_id ON public.property_private
FOR EACH ROW
EXECUTE FUNCTION public.sync_child_broker_id_from_property();

ALTER TABLE public.property_private ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.property_private FROM PUBLIC;
REVOKE ALL ON TABLE public.property_private FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.property_private TO authenticated;

DROP POLICY IF EXISTS property_private_select_own ON public.property_private;
DROP POLICY IF EXISTS property_private_insert_own ON public.property_private;
DROP POLICY IF EXISTS property_private_update_own ON public.property_private;
DROP POLICY IF EXISTS property_private_delete_own ON public.property_private;

CREATE POLICY property_private_select_own
ON public.property_private
FOR SELECT
TO authenticated
USING (broker_id = (SELECT private.current_broker_id()));

CREATE POLICY property_private_insert_own
ON public.property_private
FOR INSERT
TO authenticated
WITH CHECK (
  broker_id = (SELECT private.current_broker_id())
  AND EXISTS (
    SELECT 1
    FROM public.properties p
    WHERE p.id = property_id
      AND p.broker_id = (SELECT private.current_broker_id())
  )
);

CREATE POLICY property_private_update_own
ON public.property_private
FOR UPDATE
TO authenticated
USING (broker_id = (SELECT private.current_broker_id()))
WITH CHECK (
  broker_id = (SELECT private.current_broker_id())
  AND EXISTS (
    SELECT 1
    FROM public.properties p
    WHERE p.id = property_id
      AND p.broker_id = (SELECT private.current_broker_id())
  )
);

CREATE POLICY property_private_delete_own
ON public.property_private
FOR DELETE
TO authenticated
USING (broker_id = (SELECT private.current_broker_id()));
