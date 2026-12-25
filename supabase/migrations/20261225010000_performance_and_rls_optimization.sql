-- ==============================================================================
-- PERFORMANCE & RLS OPTIMIZATION MIGRATION (2026-12-25)
-- Mirrors live Supabase changes:
--   1. Adds 7 covering indexes for foreign keys (eliminates unindexed_foreign_keys)
--   2. Wraps auth.uid()/auth.jwt() in (select ...) (eliminates auth_rls_initplan)
--   3. Splits FOR ALL / merges SELECT policies (eliminates multiple_permissive_policies)
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_email_campaigns_template_id ON public.email_campaigns(template_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_campaign_id ON public.email_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_note_downloads_user_id ON public.note_downloads(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_approved_by ON public.notes(approved_by);
CREATE INDEX IF NOT EXISTS idx_opportunity_comments_user_id ON public.opportunity_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_opportunity_likes_user_id ON public.opportunity_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notification_reads_notification_id ON public.user_notification_reads(notification_id);

-- opportunity_likes
DROP POLICY IF EXISTS "Users can delete own likes" ON public.opportunity_likes;
CREATE POLICY "Users can delete own likes" ON public.opportunity_likes FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Users can insert own likes" ON public.opportunity_likes;
CREATE POLICY "Users can insert own likes" ON public.opportunity_likes FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

-- opportunity_comments
DROP POLICY IF EXISTS "Users can delete own comments" ON public.opportunity_comments;
CREATE POLICY "Users can delete own comments" ON public.opportunity_comments FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Users can insert own comments" ON public.opportunity_comments;
CREATE POLICY "Users can insert own comments" ON public.opportunity_comments FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Users can update own comments" ON public.opportunity_comments;
CREATE POLICY "Users can update own comments" ON public.opportunity_comments FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- admin_roles
DROP POLICY IF EXISTS "Users read own admin role or owner reads all" ON public.admin_roles;
CREATE POLICY "Users read own admin role or owner reads all" ON public.admin_roles FOR SELECT TO authenticated
  USING ((lower(TRIM(BOTH FROM user_email)) = lower(TRIM(BOTH FROM COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text)))) OR public.is_active_owner());

-- note_downloads
DROP POLICY IF EXISTS "Only owner can view all downloads" ON public.note_downloads;
DROP POLICY IF EXISTS "Users can view their own downloads" ON public.note_downloads;
DROP POLICY IF EXISTS "Users or owner can view downloads" ON public.note_downloads;
CREATE POLICY "Users or owner can view downloads" ON public.note_downloads FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.is_active_owner());
DROP POLICY IF EXISTS "Users can insert their own downloads" ON public.note_downloads;
CREATE POLICY "Users can insert their own downloads" ON public.note_downloads FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

-- profiles
DROP POLICY IF EXISTS "Only owner can read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can read their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users or owner can read profiles" ON public.profiles;
CREATE POLICY "Users or owner can read profiles" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.is_active_owner());
DROP POLICY IF EXISTS "Owners can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users or owner can update profiles" ON public.profiles;
CREATE POLICY "Users or owner can update profiles" ON public.profiles FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) OR public.is_active_owner())
  WITH CHECK (user_id = (select auth.uid()) OR public.is_active_owner());
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

-- user_notification_reads
DROP POLICY IF EXISTS "Users can manage their own reads" ON public.user_notification_reads;
CREATE POLICY "Users can manage their own reads" ON public.user_notification_reads FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- premium_purchases
DROP POLICY IF EXISTS "Owner manages all purchases" ON public.premium_purchases;
DROP POLICY IF EXISTS "Users can view their own purchases" ON public.premium_purchases;
DROP POLICY IF EXISTS "Users or owner can view purchases" ON public.premium_purchases;
DROP POLICY IF EXISTS "Owner can insert purchases" ON public.premium_purchases;
DROP POLICY IF EXISTS "Owner can update purchases" ON public.premium_purchases;
DROP POLICY IF EXISTS "Owner can delete purchases" ON public.premium_purchases;
CREATE POLICY "Users or owner can view purchases" ON public.premium_purchases FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.is_active_owner());
CREATE POLICY "Owner can insert purchases" ON public.premium_purchases FOR INSERT TO authenticated
  WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can update purchases" ON public.premium_purchases FOR UPDATE TO authenticated
  USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can delete purchases" ON public.premium_purchases FOR DELETE TO authenticated
  USING (public.is_active_owner());

-- company_directory
DROP POLICY IF EXISTS "Owner can manage companies" ON public.company_directory;
DROP POLICY IF EXISTS "Paid users or owner can view companies" ON public.company_directory;
DROP POLICY IF EXISTS "Owner can insert companies" ON public.company_directory;
DROP POLICY IF EXISTS "Owner can update companies" ON public.company_directory;
DROP POLICY IF EXISTS "Owner can delete companies" ON public.company_directory;
CREATE POLICY "Paid users or owner can view companies" ON public.company_directory FOR SELECT TO authenticated
  USING (public.is_active_owner() OR EXISTS (
    SELECT 1 FROM public.premium_purchases pp
    WHERE pp.user_id = (select auth.uid()) AND pp.plan = 'companies' AND pp.payment_status IN ('completed', 'free')
  ));
CREATE POLICY "Owner can insert companies" ON public.company_directory FOR INSERT TO authenticated WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can update companies" ON public.company_directory FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can delete companies" ON public.company_directory FOR DELETE TO authenticated USING (public.is_active_owner());

-- hr_contacts
DROP POLICY IF EXISTS "Owner can manage hr contacts" ON public.hr_contacts;
DROP POLICY IF EXISTS "Paid users or owner can view hr contacts" ON public.hr_contacts;
DROP POLICY IF EXISTS "Owner can insert hr contacts" ON public.hr_contacts;
DROP POLICY IF EXISTS "Owner can update hr contacts" ON public.hr_contacts;
DROP POLICY IF EXISTS "Owner can delete hr contacts" ON public.hr_contacts;
CREATE POLICY "Paid users or owner can view hr contacts" ON public.hr_contacts FOR SELECT TO authenticated
  USING (public.is_active_owner() OR EXISTS (
    SELECT 1 FROM public.premium_purchases pp
    WHERE pp.user_id = (select auth.uid()) AND pp.plan = 'hr_emails' AND pp.payment_status IN ('completed', 'free')
  ));
CREATE POLICY "Owner can insert hr contacts" ON public.hr_contacts FOR INSERT TO authenticated WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can update hr contacts" ON public.hr_contacts FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
CREATE POLICY "Owner can delete hr contacts" ON public.hr_contacts FOR DELETE TO authenticated USING (public.is_active_owner());

-- notifications
DROP POLICY IF EXISTS "Only owner can manage notifications" ON public.notifications;
DROP POLICY IF EXISTS "Only owner can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Only owner can update notifications" ON public.notifications;
DROP POLICY IF EXISTS "Only owner can delete notifications" ON public.notifications;
CREATE POLICY "Only owner can insert notifications" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.is_active_owner());
CREATE POLICY "Only owner can update notifications" ON public.notifications FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
CREATE POLICY "Only owner can delete notifications" ON public.notifications FOR DELETE TO authenticated USING (public.is_active_owner());

-- recommended_notes
DROP POLICY IF EXISTS "Only owner can write recommended_notes" ON public.recommended_notes;
DROP POLICY IF EXISTS "Only owner can insert recommended_notes" ON public.recommended_notes;
DROP POLICY IF EXISTS "Only owner can update recommended_notes" ON public.recommended_notes;
DROP POLICY IF EXISTS "Only owner can delete recommended_notes" ON public.recommended_notes;
CREATE POLICY "Only owner can insert recommended_notes" ON public.recommended_notes FOR INSERT TO authenticated WITH CHECK (public.is_active_owner());
CREATE POLICY "Only owner can update recommended_notes" ON public.recommended_notes FOR UPDATE TO authenticated USING (public.is_active_owner()) WITH CHECK (public.is_active_owner());
CREATE POLICY "Only owner can delete recommended_notes" ON public.recommended_notes FOR DELETE TO authenticated USING (public.is_active_owner());

-- ai_rate_limits
DROP POLICY IF EXISTS "Users can view own rate limits" ON public.ai_rate_limits;
CREATE POLICY "Users can view own rate limits" ON public.ai_rate_limits FOR SELECT TO authenticated
  USING (user_email = ((select auth.jwt()) ->> 'email'::text));

-- admin_applications
DROP POLICY IF EXISTS "Owner or applicant can view admin applications" ON public.admin_applications;
CREATE POLICY "Owner or applicant can view admin applications" ON public.admin_applications FOR SELECT TO authenticated
  USING (public.is_active_owner() OR lower(TRIM(BOTH FROM email)) = lower(TRIM(BOTH FROM COALESCE(((select auth.jwt()) ->> 'email'::text), ''::text))));

-- Missing ai_sessions table (required by hardened ai-assistant / ai-unlock session tokens)
CREATE TABLE IF NOT EXISTS public.ai_sessions (
  token_hash text PRIMARY KEY,
  identifier text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_sessions_expires_at ON public.ai_sessions(expires_at);

ALTER TABLE public.ai_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages ai_sessions" ON public.ai_sessions;
CREATE POLICY "Service role manages ai_sessions"
  ON public.ai_sessions FOR ALL TO service_role
  USING (true) WITH CHECK (true);
