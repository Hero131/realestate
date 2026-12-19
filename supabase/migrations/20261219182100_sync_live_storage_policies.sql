-- Sync live storage.buckets settings and storage.objects RLS policies

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-images',
  'property-images',
  true,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS property_images_storage_public_read ON storage.objects;
DROP POLICY IF EXISTS property_images_storage_insert_own ON storage.objects;
DROP POLICY IF EXISTS property_images_storage_update_own ON storage.objects;
DROP POLICY IF EXISTS property_images_storage_delete_own ON storage.objects;

DROP POLICY IF EXISTS "Brokers can upload own property images" ON storage.objects;
DROP POLICY IF EXISTS "Brokers can update own property images" ON storage.objects;
DROP POLICY IF EXISTS "Brokers can delete own property images" ON storage.objects;
DROP POLICY IF EXISTS "Brokers can view own property images" ON storage.objects;
DROP POLICY IF EXISTS "Public can view published property images" ON storage.objects;

CREATE POLICY "Brokers can upload own property images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'property-images'
  AND (storage.foldername(name))[1] = (SELECT private.current_broker_id()::text)
  AND EXISTS (
    SELECT 1 FROM public.properties p
    WHERE p.id::text = (storage.foldername(name))[2]
      AND p.broker_id = (SELECT private.current_broker_id())
  )
);

CREATE POLICY "Brokers can update own property images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'property-images'
  AND (storage.foldername(name))[1] = (SELECT private.current_broker_id()::text)
)
WITH CHECK (
  bucket_id = 'property-images'
  AND (storage.foldername(name))[1] = (SELECT private.current_broker_id()::text)
);

CREATE POLICY "Brokers can delete own property images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'property-images'
  AND (storage.foldername(name))[1] = (SELECT private.current_broker_id()::text)
);

CREATE POLICY "Brokers can view own property images"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'property-images'
  AND (storage.foldername(name))[1] = (SELECT private.current_broker_id()::text)
);

CREATE POLICY "Public can view published property images"
ON storage.objects
FOR SELECT
TO anon
USING (
  bucket_id = 'property-images'
  AND EXISTS (
    SELECT 1 FROM public.properties p
    WHERE p.id::text = (storage.foldername(name))[2]
      AND p.status = 'published'
  )
);
