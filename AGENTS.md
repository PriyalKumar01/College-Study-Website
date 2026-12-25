# StudyHub (College Study Hub) — Compact Agent Map

Read this file FIRST before scanning the codebase. It saves tokens and enforces security/stability invariants.

## 1. Stack & Key IDs
- **Frontend:** React 18 + Vite 5 + TypeScript + Tailwind + shadcn/ui + React Router v6 + TanStack Query v5
- **Hosting:** Netlify (`https://college-study.netlify.app`), auto-deploys from `main`
- **Main Supabase Project:** `axalbmmjqdezbkpffore` (`https://axalbmmjqdezbkpffore.supabase.co`, `ap-south-1`)
- **Separate RAG/TEMP Supabase Project (do NOT touch unless asked):** `xjxdauvimiflzbozycki`
- **Storage:** Cloudflare R2 (`college-study-notes`) via Netlify Function proxy + Supabase Storage (`study-materials`, `opportunity-images`, `avatars`, `resumes`, `notes-files`)
- **Owner Email:** `priyalkumar06@gmail.com`

## 2. Core Entrypoints
- `src/App.tsx` — root providers, `SecurityShield`, `ProtectedRoute`, `Routes`, `navItems`
- `src/nav-items.tsx` — route registry for protected pages
- `src/contexts/AuthContext.tsx` — session, role (`owner`/`admin`/`member`), `banned_until`, `approvalStatus` (fail-closed)
- `src/components/ProtectedRoute.tsx` — blocks unauth, `pending`, `rejected`; trusts `email_confirmed_at` only
- `src/components/AuthModal.tsx` — login/signup/forgot with hCaptcha (`HCAPTCHA_SITE_KEY`)
- `src/pages/OwnerDashboard.tsx` — owner-only management console (emails, users, purchases, coupons, applications, recommendations)
- `src/pages/AdminDashboard.tsx` — active admin console (notes & opportunities only; excludes `removed` role)
- `src/components/admin/MassEmailDashboard.tsx` — owner-only batch campaign UI (uses refs for queue timers to avoid stale closures)
- `src/pages/GateStudyQuiz.tsx` — uses `src/lib/sanitizeHtml.ts` (DOMPurify) for all quiz HTML renders

## 3. Proxy & Server Functions
- `netlify/functions/sync-r2.mjs` — R2 upload/list/delete proxy; requires Supabase JWT + active admin (`delete` is owner-only), origin allowlist, MIME allowlist, 5 MB base64 cap
- `src/lib/r2Sync.ts` — browser client sending `Authorization: Bearer <token>` to `/api/sync-r2` (never AWS SDK in browser)
- `src/lib/emailService.ts` — routes campaign sends strictly to `send-campaign-emails` Edge Function
- `src/lib/storageUpload.ts` — refuses silent fallback to anon key when session expires

### Supabase Edge Functions (`axalbmmjqdezbkpffore`, all deployed & hardened)
| Function | `verify_jwt` | Auth Model | Secrets Used |
| --- | --- | --- | --- |
| `send-campaign-emails` | `true` | Owner only (`verifyActiveOwner`) | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `RESEND_API_KEY`, `SITE_URL` |
| `send-otp-email` | `false` | `service_role` or `INTERNAL_FUNCTION_SECRET` (timing-safe) | `RESEND_API_KEY`, `RESEND_FROM`, `INTERNAL_FUNCTION_SECRET` |
| `update-blocked-domains` | `true` | Timing-safe Bearer secret | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| `ai-unlock` | `false` | Brute-force lockout (`5/15m`) + timing-safe compare | `AI_ACCESS_CODE` |
| `ai-assistant` | `false` | Server rate limit (fail-closed), no client systemPrompt | `AI_ACCESS_CODE`, `GEMINI_API_KEY`, `OPENAI_API_KEY` |
| `rag-chat` | `false` | Server rate limit, prompt-injection guard | `AI_ACCESS_CODE`, `GEMINI_API_KEY`, `OPENAI_API_KEY` |
| `rag-extract` | `false` | Auth required + 8 MB DOCX ZIP-bomb guard | `GEMINI_API_KEY` |
| `rag-ingest` | `true` | Auth + DOCX ZIP-bomb guard | `GEMINI_API_KEY` |
| `rag-ingest-site-knowledge` | `true` | Active admin/owner JWT | `GEMINI_API_KEY` |

> Note: Never add `VITE_` prefix to secrets. `.env.local` is gitignored.

## 4. Database Security Invariants (`supabase/migrations/20261225000000_security_hardening_lockdown.sql`)
- `public.is_active_owner()` — true only for `priyalkumar06@gmail.com` or `admin_roles.role IN ('owner','super_admin')`
- `public.is_active_admin()` — owner OR active `admin` (`role != 'removed'`)
- **Strictly Owner-only:** `email_campaigns`, `email_logs`, `email_templates`, `signup_attempts` (R/U/D), `admin_applications` (U/D; S=owner or own email; I=`pending` only), `note_downloads` (view all), `profiles` (read/update all), `recommended_notes` (write), `admin_roles` (write), `coupon_codes`, `premium_purchases` (manage), `hr_contacts` (manage), `company_directory` (manage), `notifications` (write), `notes` DELETE, `storage.objects` `study-materials` DELETE, `get_user_login_activity`, `get_owner_full_dashboard_stats`, `get_owner_premium_purchases`, `admin_purge_test_user`, `owner_update_profile_academic`
- **Active Admin:** `notes` (S/I/U), `storage.objects` `study-materials` (S/I/U for `x-upsert: true`), `opportunities`, `scholarships`, `contributors`, `opportunity-images`
- **Profile trigger:** `protect_profile_security_columns_trigger` blocks non-owners from modifying `approval_status` or `banned_until`
- **Coupons/Premium:** always via `validate_coupon` and `record_free_purchase` RPCs (never direct client inserts or hardcoded codes)

## 5. Known Gotchas & Large Files
- `src/data/gateQuizzesData.ts` is **32.48 MB** (builds a 34 MB chunk) — **do NOT grep across `src/` blindly**; exclude `src/data/gateQuizzesData.ts` or target specific folders.
- `hr_contacts.json`, `src/data/static_companies.json`, `src/data/static_hr.json` are gitignored (live data is in RLS-protected Supabase tables).
- `public.ai_sessions` stores hashed 7-day AI unlock tokens (`service_role` only).
- `supabase/migrations/20261225010000_performance_and_rls_optimization.sql` holds the 7 FK indexes, `(select auth.uid())` RLS initplan optimizations, and `ai_sessions`.
- Unused orphan Edge Function `resume-analysis` exists live on Supabase without local source (real Resume Analyzer calls `ai-assistant`).

## 6. Verification Command (Run After Every Edit)
```bash
npm run verify
```
Runs `tsc --noEmit` + `eslint . --quiet` + `vite build`. CI (`.github/workflows/ci.yml`) also scans for leaked secrets.
