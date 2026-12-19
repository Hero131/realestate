-- Phase 5: Add brokers.slug + allow anon public read by slug without exposing auth_user_id

ALTER TABLE public.brokers
ADD COLUMN IF NOT EXISTS slug text;

UPDATE public.brokers
SET slug = trim(both '-' from regexp_replace(lower(trim(company_name)), '[^a-z0-9]+', '-', 'g'))
WHERE slug IS NULL OR length(trim(slug)) = 0;

ALTER TABLE public.brokers
ALTER COLUMN slug SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brokers_slug_unique'
  ) THEN
    ALTER TABLE public.brokers
    ADD CONSTRAINT brokers_slug_unique UNIQUE (slug);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brokers_slug_format_valid'
  ) THEN
    ALTER TABLE public.brokers
    ADD CONSTRAINT brokers_slug_format_valid CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS brokers_slug_idx ON public.brokers (slug);

DROP POLICY IF EXISTS brokers_select_public_profile ON public.brokers;

CREATE POLICY brokers_select_public_profile
ON public.brokers
FOR SELECT
TO anon
USING (true);

REVOKE SELECT ON public.brokers FROM anon;
GRANT SELECT (id, company_name, phone, whatsapp, slug, created_at, updated_at) ON public.brokers TO anon;
