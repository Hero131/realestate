-- Phase 6: Add featured_rank (1..3 per broker) and update property_type enum values

-- 1. Add nullable featured_rank column with 1..3 check constraint
ALTER TABLE public.properties
ADD COLUMN IF NOT EXISTS featured_rank smallint;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'properties_featured_rank_valid'
  ) THEN
    ALTER TABLE public.properties
    ADD CONSTRAINT properties_featured_rank_valid
    CHECK (featured_rank IS NULL OR featured_rank BETWEEN 1 AND 3);
  END IF;
END $$;

-- 2. Unique partial index: each broker can pin at most one property to rank 1, 2, or 3
CREATE UNIQUE INDEX IF NOT EXISTS properties_broker_featured_rank_unique
ON public.properties (broker_id, featured_rank)
WHERE featured_rank IS NOT NULL;

-- 3. Backfill up to 3 is_featured=true properties per broker (published first, then newest)
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY broker_id
      ORDER BY
        CASE WHEN status = 'published' THEN 0 ELSE 1 END,
        updated_at DESC,
        created_at DESC
    ) AS rn
  FROM public.properties
  WHERE is_featured = true
)
UPDATE public.properties p
SET featured_rank = r.rn::smallint
FROM ranked r
WHERE p.id = r.id
  AND r.rn <= 3
  AND p.featured_rank IS NULL;

-- 4. Expand property_type CHECK constraint for the new single-source-of-truth list
ALTER TABLE public.properties
DROP CONSTRAINT IF EXISTS properties_property_type_valid;

-- Map existing demo values sensibly to the new categories
UPDATE public.properties
SET property_type = 'baganbari'
WHERE property_type = 'villa'
  AND title ILIKE '%courtyard%';

UPDATE public.properties
SET property_type = 'bungalow'
WHERE property_type = 'villa';

ALTER TABLE public.properties
ADD CONSTRAINT properties_property_type_valid CHECK (
  property_type IN (
    'apartment',
    'house',
    'bungalow',
    'baganbari',
    'plot',
    'commercial',
    'farmhouse'
  )
);
