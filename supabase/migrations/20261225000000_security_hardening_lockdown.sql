-- ==============================================================================
-- COLLEGE STUDY HUB — COMPREHENSIVE SECURITY HARDENING LOCKDOWN MIGRATION
-- Date: 2026-12-25 (v2 — Safe on BOTH Main & RAG Supabase projects!)
-- Fixes:
--   1. ERROR 42704: type "vector" does not exist (now guarded with to_regtype!)
--   2. Admin PDF upload RLS violation on storage.objects ('study-materials')
--      by adding SELECT + INSERT + UPDATE policies for active admins & trimming emails.
--   3. All critical RLS, privilege-escalation, free-premium, data-scraping,
--      account-deletion, and search_path vulnerabilities.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SAFE SECURITY DEFINER ROLE HELPERS (Eliminates RLS recursion, case & 'removed' bugs)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_owner()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')));
BEGIN
  IF v_email = 'priyalkumar06@gmail.com' THEN
    RETURN true;
  END IF;

  IF to_regclass('public.admin_roles') IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE LOWER(TRIM(ar.user_email)) = v_email
      AND LOWER(TRIM(ar.role)) IN ('owner', 'super_admin')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')));
BEGIN
  IF public.is_active_owner() THEN
    RETURN true;
  END IF;

  IF to_regclass('public.admin_roles') IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE LOWER(TRIM(ar.user_email)) = v_email
      AND LOWER(TRIM(ar.role)) IN ('owner', 'super_admin', 'admin')
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_active_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_owner() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. LOCK DOWN public.admin_roles (Close open INSERT, admin->owner UPDATE, public PII read)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.admin_roles') IS NOT NULL THEN
    ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "System can insert admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Admins can read all admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Anyone can read admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Owner can update admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Owner can delete admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Users read own admin role or owner reads all" ON public.admin_roles;
    DROP POLICY IF EXISTS "Only owner can insert admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Only owner can update admin roles" ON public.admin_roles;
    DROP POLICY IF EXISTS "Only owner can delete admin roles" ON public.admin_roles;

    EXECUTE $p$
      CREATE POLICY "Users read own admin role or owner reads all"
      ON public.admin_roles FOR SELECT
      TO authenticated
      USING (
        LOWER(TRIM(user_email)) = LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')))
        OR public.is_active_owner()
      )
    $p$;

    EXECUTE $p$
      CREATE POLICY "Only owner can insert admin roles"
      ON public.admin_roles FOR INSERT
      TO authenticated
      WITH CHECK (public.is_active_owner())
    $p$;

    EXECUTE $p$
      CREATE POLICY "Only owner can update admin roles"
      ON public.admin_roles FOR UPDATE
      TO authenticated
      USING (public.is_active_owner())
      WITH CHECK (public.is_active_owner())
    $p$;

    EXECUTE $p$
      CREATE POLICY "Only owner can delete admin roles"
      ON public.admin_roles FOR DELETE
      TO authenticated
      USING (public.is_active_owner())
    $p$;

    -- Public non-PII view for Contributors / Team display (NO emails, NO phone numbers)
    DROP VIEW IF EXISTS public.public_admin_team;
    EXECUTE $v$
      CREATE VIEW public.public_admin_team AS
      SELECT
        id,
        user_name,
        role,
        branch,
        batch,
        college,
        from_date,
        to_date
      FROM public.admin_roles
      WHERE LOWER(TRIM(role)) IN ('owner', 'super_admin', 'admin')
    $v$;

    GRANT SELECT ON public.public_admin_team TO anon, authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. LOCK DOWN & FIX ADMIN PDF UPLOAD ON storage.objects ('study-materials' BUCKET)
--    IMPORTANT: Supabase Storage x-upsert=true requires SELECT + INSERT + UPDATE!
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    -- Ensure bucket exists with safe size limit & public URL serving
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'study-materials',
      'study-materials',
      true,
      52428800,
      ARRAY[
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      ]::text[]
    )
    ON CONFLICT (id) DO UPDATE SET
      public = true,
      file_size_limit = 52428800;

    DROP POLICY IF EXISTS "Public read access for study-materials" ON storage.objects;
    DROP POLICY IF EXISTS "Authenticated users can upload study-materials" ON storage.objects;
    DROP POLICY IF EXISTS "Users can update their own study-materials" ON storage.objects;
    DROP POLICY IF EXISTS "Users can delete study-materials" ON storage.objects;
    DROP POLICY IF EXISTS "Anyone can view study materials" ON storage.objects;
    DROP POLICY IF EXISTS "Users can upload their own notes files" ON storage.objects;
    DROP POLICY IF EXISTS "Users can view notes files" ON storage.objects;
    DROP POLICY IF EXISTS "Users can update their own notes files" ON storage.objects;
    DROP POLICY IF EXISTS "Users can delete their own notes files" ON storage.objects;
    DROP POLICY IF EXISTS "Owner and admins can delete study materials" ON storage.objects;
    DROP POLICY IF EXISTS "Users can delete own uploads" ON storage.objects;
    DROP POLICY IF EXISTS "Only owner can delete study materials" ON storage.objects;
    DROP POLICY IF EXISTS "Active admins can select study materials" ON storage.objects;
    DROP POLICY IF EXISTS "Active admins can upload study materials" ON storage.objects;
    DROP POLICY IF EXISTS "Active admins can update study materials" ON storage.objects;

    -- Required for x-upsert=true checks & admin file listings (public bucket files still load via direct URL)
    EXECUTE $p$
      CREATE POLICY "Active admins can select study materials"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'study-materials'
        AND public.is_active_admin()
      )
    $p$;

    -- Admins & Owner can upload PDFs / study materials
    EXECUTE $p$
      CREATE POLICY "Active admins can upload study materials"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'study-materials'
        AND public.is_active_admin()
      )
    $p$;

    -- Required for x-upsert=true & replacing files
    EXECUTE $p$
      CREATE POLICY "Active admins can update study materials"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'study-materials'
        AND public.is_active_admin()
      )
      WITH CHECK (
        bucket_id = 'study-materials'
        AND public.is_active_admin()
      )
    $p$;

    -- Only Owner can permanently delete files
    EXECUTE $p$
      CREATE POLICY "Only owner can delete study materials"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'study-materials'
        AND public.is_active_owner()
      )
    $p$;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3B. LOCK DOWN public.notes (Allows active admins to upload/update notes safely)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.notes') IS NOT NULL THEN
    ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Public can view notes" ON public.notes;
    DROP POLICY IF EXISTS "Public can insert notes" ON public.notes;
    DROP POLICY IF EXISTS "Public can update notes" ON public.notes;
    DROP POLICY IF EXISTS "Public can delete notes" ON public.notes;
    DROP POLICY IF EXISTS "Anyone can view approved notes" ON public.notes;
    DROP POLICY IF EXISTS "Admins can view all notes" ON public.notes;
    DROP POLICY IF EXISTS "Active admins can insert notes" ON public.notes;
    DROP POLICY IF EXISTS "Active admins can update notes" ON public.notes;
    DROP POLICY IF EXISTS "Only owner can delete notes" ON public.notes;

    EXECUTE $p$
      CREATE POLICY "Anyone can view approved notes"
      ON public.notes FOR SELECT
      USING (
        COALESCE(approved, false) = true
        OR COALESCE(status, '') = 'approved'
        OR public.is_active_admin()
      )
    $p$;

    EXECUTE $p$
      CREATE POLICY "Active admins can insert notes"
      ON public.notes FOR INSERT
      TO authenticated
      WITH CHECK (public.is_active_admin())
    $p$;

    EXECUTE $p$
      CREATE POLICY "Active admins can update notes"
      ON public.notes FOR UPDATE
      TO authenticated
      USING (public.is_active_admin())
      WITH CHECK (public.is_active_admin())
    $p$;

    EXECUTE $p$
      CREATE POLICY "Only owner can delete notes"
      ON public.notes FOR DELETE
      TO authenticated
      USING (public.is_active_owner())
    $p$;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. LOCK DOWN public.premium_purchases & public.coupon_codes (Stop free-premium bypass)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.premium_purchases') IS NOT NULL THEN
    ALTER TABLE public.premium_purchases ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can insert their own purchases" ON public.premium_purchases;
    DROP POLICY IF EXISTS "Users can update their own purchases" ON public.premium_purchases;
    DROP POLICY IF EXISTS "Users can view their own purchases" ON public.premium_purchases;
    DROP POLICY IF EXISTS "Owner can view all purchases" ON public.premium_purchases;
    DROP POLICY IF EXISTS "Owner manages all purchases" ON public.premium_purchases;

    EXECUTE $p$
      CREATE POLICY "Users can view their own purchases"
      ON public.premium_purchases FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id)
    $p$;

    EXECUTE $p$
      CREATE POLICY "Owner manages all purchases"
      ON public.premium_purchases FOR ALL
      TO authenticated
      USING (public.is_active_owner())
      WITH CHECK (public.is_active_owner())
    $p$;
  END IF;

  IF to_regclass('public.coupon_codes') IS NOT NULL THEN
    ALTER TABLE public.coupon_codes ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Anyone can read active coupons" ON public.coupon_codes;
    DROP POLICY IF EXISTS "Owner can manage coupons" ON public.coupon_codes;

    EXECUTE $p$
      CREATE POLICY "Owner can manage coupons"
      ON public.coupon_codes FOR ALL
      TO authenticated
      USING (public.is_active_owner())
      WITH CHECK (public.is_active_owner())
    $p$;
  END IF;
END $$;

-- Secure coupon validation RPC (with SET search_path = public)
DO $$
BEGIN
  IF to_regclass('public.coupon_codes') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.validate_coupon(
        p_code text,
        p_plan text
      ) RETURNS json
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $body$
      DECLARE
        v_coupon record;
      BEGIN
        IF auth.uid() IS NULL THEN
          RETURN json_build_object('valid', false, 'message', 'Authentication required');
        END IF;

        IF p_code IS NULL OR TRIM(p_code) = '' THEN
          RETURN json_build_object('valid', false, 'message', 'Invalid coupon code');
        END IF;

        SELECT * INTO v_coupon
        FROM public.coupon_codes
        WHERE UPPER(code) = UPPER(TRIM(p_code))
          AND is_active = true;

        IF NOT FOUND THEN
          RETURN json_build_object('valid', false, 'message', 'Invalid or expired coupon code');
        END IF;

        IF v_coupon.applicable_plan <> 'all' AND v_coupon.applicable_plan <> p_plan THEN
          RETURN json_build_object('valid', false, 'message', 'Coupon not applicable for this plan');
        END IF;

        IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN
          RETURN json_build_object('valid', false, 'message', 'Coupon usage limit reached');
        END IF;

        RETURN json_build_object(
          'valid', true,
          'discount_percent', v_coupon.discount_percent,
          'message', 'Coupon applied successfully!'
        );
      END;
      $body$;
    $fn$;

    REVOKE EXECUTE ON FUNCTION public.validate_coupon(text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.validate_coupon(text, text) TO authenticated, service_role;
  END IF;

  IF to_regclass('public.coupon_codes') IS NOT NULL AND to_regclass('public.premium_purchases') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.record_free_purchase(
        p_plan text,
        p_coupon text,
        p_discount integer DEFAULT NULL
      ) RETURNS json
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $body$
      DECLARE
        v_user_id uuid := auth.uid();
        v_email text := LOWER(TRIM(COALESCE(auth.email(), '')));
        v_original integer;
        v_coupon record;
        v_clean_coupon text := UPPER(TRIM(COALESCE(p_coupon, '')));
      BEGIN
        IF v_user_id IS NULL THEN
          RETURN json_build_object('success', false, 'message', 'Not authenticated');
        END IF;

        IF p_plan NOT IN ('companies', 'hr_emails', 'resume', 'roadmaps', 'gate_study', 'coding_calendar') THEN
          RETURN json_build_object('success', false, 'message', 'Invalid plan');
        END IF;

        IF EXISTS (
          SELECT 1 FROM public.premium_purchases
          WHERE user_id = v_user_id
            AND plan = p_plan
            AND payment_status IN ('completed', 'free')
        ) THEN
          RETURN json_build_object('success', true, 'message', 'Already purchased');
        END IF;

        SELECT * INTO v_coupon
        FROM public.coupon_codes
        WHERE UPPER(code) = v_clean_coupon
          AND is_active = true
        FOR UPDATE;

        IF NOT FOUND THEN
          RETURN json_build_object('success', false, 'message', 'Invalid or expired coupon code');
        END IF;

        IF v_coupon.applicable_plan <> 'all' AND v_coupon.applicable_plan <> p_plan THEN
          RETURN json_build_object('success', false, 'message', 'Coupon not applicable for this plan');
        END IF;

        IF v_coupon.discount_percent < 100 THEN
          RETURN json_build_object('success', false, 'message', 'Coupon does not cover 100% of this plan');
        END IF;

        IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN
          RETURN json_build_object('success', false, 'message', 'Coupon usage limit reached');
        END IF;

        v_original := CASE
          WHEN p_plan = 'companies' THEN 14900
          WHEN p_plan = 'resume' THEN 16700
          WHEN p_plan = 'roadmaps' THEN 54900
          WHEN p_plan = 'gate_study' THEN 0
          WHEN p_plan = 'coding_calendar' THEN 0
          ELSE 99900
        END;

        INSERT INTO public.premium_purchases (
          user_id, user_email, plan, amount_paid, original_amount,
          coupon_used, discount_percent, payment_status, razorpay_payment_id
        ) VALUES (
          v_user_id, v_email, p_plan, 0, v_original,
          v_clean_coupon, 100, 'free', 'verified_coupon_' || v_clean_coupon
        );

        UPDATE public.coupon_codes
        SET used_count = used_count + 1
        WHERE id = v_coupon.id;

        RETURN json_build_object('success', true, 'message', 'Access granted!');
      END;
      $body$;
    $fn$;

    REVOKE EXECUTE ON FUNCTION public.record_free_purchase(text, text, integer) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.record_free_purchase(text, text, integer) TO authenticated, service_role;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. LOCK DOWN PAID DATA (company_directory & hr_contacts) AGAINST SCRAPING
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.company_directory') IS NOT NULL THEN
    ALTER TABLE public.company_directory ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Anyone can view companies" ON public.company_directory;
    DROP POLICY IF EXISTS "Owner can manage companies" ON public.company_directory;
    DROP POLICY IF EXISTS "Paid users or owner can view companies" ON public.company_directory;

    EXECUTE $p$
      CREATE POLICY "Paid users or owner can view companies"
      ON public.company_directory FOR SELECT
      TO authenticated
      USING (
        public.is_active_owner()
        OR EXISTS (
          SELECT 1 FROM public.premium_purchases pp
          WHERE pp.user_id = auth.uid()
            AND pp.plan = 'companies'
            AND pp.payment_status IN ('completed', 'free')
        )
      )
    $p$;

    EXECUTE $p$
      CREATE POLICY "Owner can manage companies"
      ON public.company_directory FOR ALL
      TO authenticated
      USING (public.is_active_owner())
      WITH CHECK (public.is_active_owner())
    $p$;
  END IF;

  IF to_regclass('public.hr_contacts') IS NOT NULL THEN
    ALTER TABLE public.hr_contacts ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Anyone can view hr contacts" ON public.hr_contacts;
    DROP POLICY IF EXISTS "Owner can manage hr contacts" ON public.hr_contacts;
    DROP POLICY IF EXISTS "Paid users or owner can view hr contacts" ON public.hr_contacts;

    EXECUTE $p$
      CREATE POLICY "Paid users or owner can view hr contacts"
      ON public.hr_contacts FOR SELECT
      TO authenticated
      USING (
        public.is_active_owner()
        OR EXISTS (
          SELECT 1 FROM public.premium_purchases pp
          WHERE pp.user_id = auth.uid()
            AND pp.plan = 'hr_emails'
            AND pp.payment_status IN ('completed', 'free')
        )
      )
    $p$;

    EXECUTE $p$
      CREATE POLICY "Owner can manage hr contacts"
      ON public.hr_contacts FOR ALL
      TO authenticated
      USING (public.is_active_owner())
      WITH CHECK (public.is_active_owner())
    $p$;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 6. LOCK DOWN AI TABLES & BRUTE-FORCE PROTECTION TABLE
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.ai_rate_limits') IS NOT NULL THEN
    ALTER TABLE public.ai_rate_limits ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Service role can insert rate limits" ON public.ai_rate_limits;
    EXECUTE $p$
      CREATE POLICY "Service role can insert rate limits"
      ON public.ai_rate_limits FOR INSERT
      TO service_role
      WITH CHECK (true)
    $p$;
    REVOKE INSERT, UPDATE, DELETE ON public.ai_rate_limits FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regclass('public.ai_pdf_uploads') IS NOT NULL THEN
    ALTER TABLE public.ai_pdf_uploads ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Service role manages pdf uploads" ON public.ai_pdf_uploads;
    EXECUTE $p$
      CREATE POLICY "Service role manages pdf uploads"
      ON public.ai_pdf_uploads FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true)
    $p$;
    REVOKE ALL ON public.ai_pdf_uploads FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.ai_unlock_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_key text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  succeeded boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_ai_unlock_attempts_key_time
  ON public.ai_unlock_attempts (client_key, attempted_at DESC);

ALTER TABLE public.ai_unlock_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages ai_unlock_attempts" ON public.ai_unlock_attempts;
CREATE POLICY "Service role manages ai_unlock_attempts"
ON public.ai_unlock_attempts FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
REVOKE ALL ON public.ai_unlock_attempts FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 7. FIX DANGEROUS SECURITY DEFINER RPCs (Safely guarded for Main & RAG projects)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_purge_test_user(p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_clean_email text;
BEGIN
  IF NOT public.is_active_owner() THEN
    RAISE EXCEPTION 'Access denied: Owner privileges required.';
  END IF;

  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_clean_email = '' THEN
    RETURN false;
  END IF;

  IF v_clean_email = 'priyalkumar06@gmail.com' THEN
    RAISE EXCEPTION 'Cannot purge owner account.';
  END IF;

  SELECT id INTO v_uid FROM auth.users WHERE LOWER(email) = v_clean_email LIMIT 1;

  IF v_uid IS NOT NULL THEN
    DELETE FROM auth.users WHERE id = v_uid;
  END IF;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    DELETE FROM public.profiles WHERE LOWER(email) = v_clean_email OR (v_uid IS NOT NULL AND user_id = v_uid);
  END IF;
  IF to_regclass('public.note_downloads') IS NOT NULL THEN
    DELETE FROM public.note_downloads WHERE LOWER(user_email) = v_clean_email OR (v_uid IS NOT NULL AND user_id = v_uid);
  END IF;
  IF to_regclass('public.premium_purchases') IS NOT NULL THEN
    DELETE FROM public.premium_purchases WHERE LOWER(user_email) = v_clean_email OR (v_uid IS NOT NULL AND user_id = v_uid);
  END IF;
  IF to_regclass('public.signup_attempts') IS NOT NULL THEN
    DELETE FROM public.signup_attempts WHERE LOWER(email) = v_clean_email;
  END IF;

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_purge_test_user(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_purge_test_user(text) TO authenticated, service_role;

DO $$
BEGIN
  IF to_regclass('public.contributors') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.increment_or_add_contributor(
        p_name   TEXT,
        p_count  INTEGER DEFAULT 1,
        p_branch TEXT DEFAULT '',
        p_batch  TEXT DEFAULT ''
      )
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $body$
      DECLARE
        v_id UUID;
        v_trimmed TEXT := TRIM(COALESCE(p_name, ''));
        v_safe_count INTEGER := LEAST(GREATEST(1, COALESCE(p_count, 1)), 50);
      BEGIN
        IF NOT public.is_active_admin() THEN
          RAISE EXCEPTION 'Access denied: Admin privileges required.';
        END IF;

        IF v_trimmed = '' THEN
          RETURN;
        END IF;

        SELECT id INTO v_id
        FROM public.contributors
        WHERE LOWER(TRIM(name)) = LOWER(v_trimmed)
        LIMIT 1;

        IF v_id IS NOT NULL THEN
          UPDATE public.contributors
          SET coins = COALESCE(coins, 0) + v_safe_count
          WHERE id = v_id;
        ELSE
          INSERT INTO public.contributors (name, role, branch, batch, coins)
          VALUES (
            v_trimmed,
            'Contributor',
            COALESCE(NULLIF(TRIM(p_branch), ''), 'Engineering'),
            COALESCE(NULLIF(TRIM(p_batch), ''), TO_CHAR(now(), 'YY')),
            v_safe_count
          );
        END IF;
      END;
      $body$;
    $fn$;

    REVOKE EXECUTE ON FUNCTION public.increment_or_add_contributor(text, integer, text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.increment_or_add_contributor(text, integer, text, text) TO authenticated, service_role;
  END IF;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.upsert_my_profile(
        p_first_name     text    DEFAULT NULL,
        p_last_name      text    DEFAULT NULL,
        p_college        text    DEFAULT NULL,
        p_branch         text    DEFAULT NULL,
        p_year           text    DEFAULT NULL,
        p_email          text    DEFAULT NULL,
        p_mobile_number  text    DEFAULT NULL,
        p_avatar_url     text    DEFAULT NULL
      )
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $body$
      DECLARE
        v_uid uuid := auth.uid();
        v_auth_email text := LOWER(TRIM(COALESCE(auth.email(), '')));
      BEGIN
        IF v_uid IS NULL THEN
          RAISE EXCEPTION 'Not authenticated';
        END IF;

        INSERT INTO public.profiles (
          user_id, email, first_name, last_name, college, branch, year, mobile_number, avatar_url, updated_at
        )
        VALUES (
          v_uid, v_auth_email, p_first_name, p_last_name, p_college, p_branch, p_year, p_mobile_number, p_avatar_url, now()
        )
        ON CONFLICT (user_id)
        DO UPDATE SET
          first_name    = EXCLUDED.first_name,
          last_name     = EXCLUDED.last_name,
          college       = EXCLUDED.college,
          branch        = EXCLUDED.branch,
          year          = EXCLUDED.year,
          email         = COALESCE(NULLIF(v_auth_email, ''), profiles.email),
          mobile_number = EXCLUDED.mobile_number,
          avatar_url    = EXCLUDED.avatar_url,
          updated_at    = now();
      END;
      $body$;
    $fn$;

    REVOKE EXECUTE ON FUNCTION public.upsert_my_profile(text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.upsert_my_profile(text, text, text, text, text, text, text, text) TO authenticated;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_user_login_activity()
RETURNS TABLE (
  id UUID,
  email TEXT,
  full_name TEXT,
  provider TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  last_sign_in_at TIMESTAMP WITH TIME ZONE,
  is_verified BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_active_owner() THEN
    RAISE EXCEPTION 'Unauthorized: Only the owner can access login activity logs.';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::TEXT,
    COALESCE(p.first_name || ' ' || COALESCE(p.last_name, ''), '')::TEXT,
    COALESCE(u.raw_app_meta_data->>'provider', 'Email')::TEXT AS provider,
    u.created_at,
    u.last_sign_in_at,
    (u.email_confirmed_at IS NOT NULL) AS is_verified
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.user_id = u.id
  ORDER BY u.last_sign_in_at DESC NULLS LAST;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_user_login_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_login_activity() TO authenticated, service_role;

-- GUARDED pgvector & optional function lockdowns (Fixes ERROR 42704: type "vector" does not exist!)
DO $$
DECLARE
  v_sig text;
BEGIN
  -- Lock down rag_hybrid_search if present (uses pg_proc directly — NEVER fails if pgvector isn't installed!)
  FOR v_sig IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'rag_hybrid_search'
  LOOP
    EXECUTE 'REVOKE EXECUTE ON FUNCTION ' || v_sig || ' FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION ' || v_sig || ' TO service_role';
  END LOOP;

  -- Lock down cleanup_old_ai_rate_limits if present
  IF to_regprocedure('public.cleanup_old_ai_rate_limits()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.cleanup_old_ai_rate_limits() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.cleanup_old_ai_rate_limits() SET search_path = public;
  END IF;

  -- Set search_path on trigger functions if present
  IF to_regprocedure('public.check_disposable_email()') IS NOT NULL THEN
    ALTER FUNCTION public.check_disposable_email() SET search_path = public;
  END IF;

  IF to_regprocedure('public.handle_profile_verification_sync()') IS NOT NULL THEN
    ALTER FUNCTION public.handle_profile_verification_sync() SET search_path = public;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 8. FIX 'removed' ADMIN CHECK ON opportunities, scholarships, notifications, contributors, profiles
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.opportunities') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Admins can insert opportunities" ON public.opportunities;
    DROP POLICY IF EXISTS "Admins can update opportunities" ON public.opportunities;
    DROP POLICY IF EXISTS "Admins can delete opportunities" ON public.opportunities;

    EXECUTE 'CREATE POLICY "Admins can insert opportunities" ON public.opportunities FOR INSERT TO authenticated WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can update opportunities" ON public.opportunities FOR UPDATE TO authenticated USING (public.is_active_admin()) WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can delete opportunities" ON public.opportunities FOR DELETE TO authenticated USING (public.is_active_admin())';
  END IF;

  IF to_regclass('public.scholarships') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Admins can insert scholarships" ON public.scholarships;
    DROP POLICY IF EXISTS "Admins can update scholarships" ON public.scholarships;
    DROP POLICY IF EXISTS "Admins can delete scholarships" ON public.scholarships;

    EXECUTE 'CREATE POLICY "Admins can insert scholarships" ON public.scholarships FOR INSERT TO authenticated WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can update scholarships" ON public.scholarships FOR UPDATE TO authenticated USING (public.is_active_admin()) WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can delete scholarships" ON public.scholarships FOR DELETE TO authenticated USING (public.is_active_admin())';
  END IF;

  IF to_regclass('public.notifications') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Only owner can manage notifications" ON public.notifications;
    EXECUTE 'CREATE POLICY "Only owner can manage notifications" ON public.notifications FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
  END IF;

  IF to_regclass('public.contributors') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Admins can insert contributors" ON public.contributors;
    DROP POLICY IF EXISTS "Admins can update contributors" ON public.contributors;
    DROP POLICY IF EXISTS "Admins can delete contributors" ON public.contributors;

    EXECUTE 'CREATE POLICY "Admins can insert contributors" ON public.contributors FOR INSERT TO authenticated WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can update contributors" ON public.contributors FOR UPDATE TO authenticated USING (public.is_active_admin()) WITH CHECK (public.is_active_admin())';
    EXECUTE 'CREATE POLICY "Admins can delete contributors" ON public.contributors FOR DELETE TO authenticated USING (public.is_active_admin())';
  END IF;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Owners and admins can update all profiles" ON public.profiles;
    DROP POLICY IF EXISTS "Owners can update all profiles" ON public.profiles;
    DROP POLICY IF EXISTS "Owners and admins can read all profiles" ON public.profiles;
    DROP POLICY IF EXISTS "Only owner can read all profiles" ON public.profiles;

    EXECUTE 'CREATE POLICY "Only owner can read all profiles" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_active_owner())';
    EXECUTE 'CREATE POLICY "Owners can update all profiles" ON public.profiles FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';

    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.protect_profile_security_columns()
      RETURNS trigger
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = public
      AS $body$
      BEGIN
        IF auth.role() <> 'service_role' AND NOT public.is_active_owner() THEN
          NEW.approval_status := OLD.approval_status;
          NEW.banned_until := OLD.banned_until;
        END IF;
        RETURN NEW;
      END;
      $body$;
    $fn$;

    DROP TRIGGER IF EXISTS protect_profile_security_columns_trigger ON public.profiles;
    CREATE TRIGGER protect_profile_security_columns_trigger
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profile_security_columns();
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 9. STRICT OWNER-ONLY LOCKDOWN FOR EMAIL STUDIO, APPLICATIONS, LOGS & BADGES
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.email_campaigns') IS NOT NULL THEN
    ALTER TABLE public.email_campaigns ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can manage campaigns" ON public.email_campaigns;
    DROP POLICY IF EXISTS "Only owner can manage campaigns" ON public.email_campaigns;
    EXECUTE 'CREATE POLICY "Only owner can manage campaigns" ON public.email_campaigns FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
  END IF;

  IF to_regclass('public.email_logs') IS NOT NULL THEN
    ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can manage logs" ON public.email_logs;
    DROP POLICY IF EXISTS "Only owner can manage logs" ON public.email_logs;
    EXECUTE 'CREATE POLICY "Only owner can manage logs" ON public.email_logs FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
  END IF;

  IF to_regclass('public.email_templates') IS NOT NULL THEN
    ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can manage templates" ON public.email_templates;
    DROP POLICY IF EXISTS "Only owner can manage templates" ON public.email_templates;
    EXECUTE 'CREATE POLICY "Only owner can manage templates" ON public.email_templates FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
  END IF;

  IF to_regclass('public.signup_attempts') IS NOT NULL THEN
    ALTER TABLE public.signup_attempts ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can select signup attempts" ON public.signup_attempts;
    DROP POLICY IF EXISTS "Admins can update signup attempts" ON public.signup_attempts;
    DROP POLICY IF EXISTS "Admins can delete signup attempts" ON public.signup_attempts;
    DROP POLICY IF EXISTS "Only owner can select signup attempts" ON public.signup_attempts;
    DROP POLICY IF EXISTS "Only owner can update signup attempts" ON public.signup_attempts;
    DROP POLICY IF EXISTS "Only owner can delete signup attempts" ON public.signup_attempts;
    EXECUTE 'CREATE POLICY "Only owner can select signup attempts" ON public.signup_attempts FOR SELECT TO authenticated USING (public.is_active_owner())';
    EXECUTE 'CREATE POLICY "Only owner can update signup attempts" ON public.signup_attempts FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
    EXECUTE 'CREATE POLICY "Only owner can delete signup attempts" ON public.signup_attempts FOR DELETE TO authenticated USING (public.is_active_owner())';
  END IF;

  IF to_regclass('public.admin_applications') IS NOT NULL THEN
    ALTER TABLE public.admin_applications ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow all select on admin_applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Allow all update on admin_applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Allow all delete on admin_applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Allow public insert on admin_applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Owner or applicant can view admin applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Only owner can update admin applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Only owner can delete admin applications" ON public.admin_applications;
    DROP POLICY IF EXISTS "Anyone can submit pending admin application" ON public.admin_applications;
    EXECUTE $p$CREATE POLICY "Owner or applicant can view admin applications" ON public.admin_applications FOR SELECT TO authenticated USING (public.is_active_owner() OR LOWER(TRIM(email)) = LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', ''))))$p$;
    EXECUTE 'CREATE POLICY "Only owner can update admin applications" ON public.admin_applications FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
    EXECUTE 'CREATE POLICY "Only owner can delete admin applications" ON public.admin_applications FOR DELETE TO authenticated USING (public.is_active_owner())';
    EXECUTE $p$CREATE POLICY "Anyone can submit pending admin application" ON public.admin_applications FOR INSERT TO public WITH CHECK (COALESCE(status, 'pending') = 'pending')$p$;
  END IF;

  IF to_regclass('public.note_downloads') IS NOT NULL THEN
    ALTER TABLE public.note_downloads ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Admins can view all downloads" ON public.note_downloads;
    DROP POLICY IF EXISTS "Only owner can view all downloads" ON public.note_downloads;
    EXECUTE 'CREATE POLICY "Only owner can view all downloads" ON public.note_downloads FOR SELECT TO authenticated USING (public.is_active_owner())';
  END IF;

  IF to_regclass('public.recommended_notes') IS NOT NULL THEN
    ALTER TABLE public.recommended_notes ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public write recommended_notes" ON public.recommended_notes;
    DROP POLICY IF EXISTS "Only owner can write recommended_notes" ON public.recommended_notes;
    EXECUTE 'CREATE POLICY "Only owner can write recommended_notes" ON public.recommended_notes FOR ALL TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner())';
  END IF;
END $$;
