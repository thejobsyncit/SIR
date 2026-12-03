-- ==============================================================================
-- Migration: Candidate Profile Onboarding & Completion Tracking
-- Date: 2026-12-02
-- ==============================================================================

ALTER TABLE IF EXISTS public.candidate_profiles
  ADD COLUMN IF NOT EXISTS profilecompleted INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS onboardingstep INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS onboardingcompletedat TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS college TEXT,
  ADD COLUMN IF NOT EXISTS graduationyear TEXT,
  ADD COLUMN IF NOT EXISTS employmentstatus TEXT;

-- Backfill existing legacy completed profiles (only those that already had
-- meaningful profile details before onboarding tracking was introduced)
UPDATE public.candidate_profiles
SET
  profilecompleted = 1,
  onboardingstep = 3,
  onboardingcompletedat = COALESCE(onboardingcompletedat, updatedat, createdat, NOW())
WHERE COALESCE(profilecompleted, 0) = 0
  AND COALESCE(profilecompletion, 0) >= 100
  AND COALESCE(TRIM(name), '') <> ''
  AND COALESCE(TRIM(phone), '') <> ''
  AND COALESCE(TRIM(education), '') <> '';
