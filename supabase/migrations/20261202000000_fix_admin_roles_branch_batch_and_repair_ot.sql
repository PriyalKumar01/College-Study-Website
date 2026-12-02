-- ==============================================================================
-- Migration: Store branch/batch/college on admin_roles, add Owner academic
-- profile update RPC, and repair misassigned 'OT' branch on admin accounts
-- ==============================================================================

-- 1. Add branch, batch, and college columns to public.admin_roles
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS branch text;
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS batch text;
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS college text;

-- 2. Backfill admin_roles branch/batch/college from approved admin_applications (if table exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'admin_applications'
  ) THEN
    UPDATE public.admin_roles ar
    SET
      branch  = COALESCE(NULLIF(TRIM(ar.branch), ''), NULLIF(TRIM(aa.branch), '')),
      batch   = COALESCE(NULLIF(TRIM(ar.batch), ''), NULLIF(TRIM(aa.batch_year), '')),
      college = COALESCE(NULLIF(TRIM(ar.college), ''), NULLIF(TRIM(aa.college), ''))
    FROM public.admin_applications aa
    WHERE LOWER(TRIM(ar.user_email)) = LOWER(TRIM(aa.email))
      AND aa.status = 'approved';

    -- Repair profiles whose branch was misassigned (e.g., 'Oil Technology (OT)')
    -- when the user's approved admin application specifies their real branch & batch
    UPDATE public.profiles p
    SET
      branch     = aa.branch,
      year       = COALESCE(NULLIF(TRIM(aa.batch_year), ''), p.year),
      college    = COALESCE(NULLIF(TRIM(aa.college), ''), p.college),
      updated_at = now()
    FROM public.admin_applications aa
    WHERE LOWER(TRIM(p.email)) = LOWER(TRIM(aa.email))
      AND aa.status = 'approved'
      AND NULLIF(TRIM(aa.branch), '') IS NOT NULL
      AND LOWER(TRIM(COALESCE(p.branch, ''))) <> LOWER(TRIM(aa.branch));

    -- Also sync auth.users metadata for those repaired accounts
    UPDATE auth.users u
    SET raw_user_meta_data = COALESCE(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
      'branch', aa.branch,
      'year', COALESCE(NULLIF(TRIM(aa.batch_year), ''), u.raw_user_meta_data->>'year'),
      'college', COALESCE(NULLIF(TRIM(aa.college), ''), u.raw_user_meta_data->>'college')
    )
    FROM public.admin_applications aa
    WHERE LOWER(TRIM(u.email)) = LOWER(TRIM(aa.email))
      AND aa.status = 'approved'
      AND NULLIF(TRIM(aa.branch), '') IS NOT NULL;
  END IF;
END $$;

