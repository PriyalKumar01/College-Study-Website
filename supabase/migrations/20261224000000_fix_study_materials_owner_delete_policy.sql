-- Strictly allow ONLY the Owner to delete objects from study-materials bucket.
-- Neither regular users nor admins can delete files from study-materials.
DROP POLICY IF EXISTS "Owner and admins can delete study materials" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own uploads" ON storage.objects;
DROP POLICY IF EXISTS "Only owner can delete study materials" ON storage.objects;
CREATE POLICY "Only owner can delete study materials"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'study-materials'
  AND lower(auth.jwt() ->> 'email') = 'priyalkumar06@gmail.com'
);

-- Also remove overly broad public SELECT policy (public buckets serve files via URL without it,
-- and removing it stops bots/clients from listing all filenames in the bucket).
DROP POLICY IF EXISTS "Anyone can view study materials" ON storage.objects;
