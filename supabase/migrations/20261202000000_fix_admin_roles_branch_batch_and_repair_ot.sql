-- ==============================================================================
-- Migration: Store branch/batch/college on admin_roles, add Owner academic
-- profile update RPC, and repair misassigned 'OT' branch on admin accounts
-- ==============================================================================

-- 1. Add branch, batch, and college columns to public.admin_roles
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS branch text;
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS batch text;
ALTER TABLE public.admin_roles ADD COLUMN IF NOT EXISTS college text;

