-- ============================================================================
-- Luvia V1.1 — Adversarial SQL/RLS Verification Script (Accounts A, B, C)
-- Run manually against your FREE Supabase dev project after applying
-- migrations 0001..0005. Uses synthetic test UUIDs ONLY.
--
-- Personas:
--   A (Owner):     00000000-0000-0000-0000-00000000000a
--   B (Partner):   00000000-0000-0000-0000-00000000000b
--   C (Unrelated): 00000000-0000-0000-0000-00000000000c
-- ============================================================================

-- 1. Verify RLS is enabled on ALL 22 public tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
-- Expected: Every table returns rowsecurity = true.

-- 2. Verify SECURITY DEFINER functions enforce fixed search_path
SELECT proname, prosecdef, proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND prosecdef = true;
-- Expected: proconfig contains search_path=public, pg_temp.

-- 3. Simulate Account B (connected partner) attempting raw personal table reads
-- (Run inside a transaction after seeding synthetic users A, B, C and an active connection)
-- BEGIN;
-- SET LOCAL role TO authenticated;
-- SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
-- SELECT count(*) FROM public.period_records;       -- MUST BE 0
-- SELECT count(*) FROM public.daily_logs;           -- MUST BE 0
-- SELECT count(*) FROM public.daily_log_symptoms;   -- MUST BE 0
-- SELECT count(*) FROM public.predictions;          -- MUST BE 0
-- SELECT count(*) FROM public.cycle_preferences;    -- MUST BE 0
-- SELECT count(*) FROM public.couple_invites;       -- MUST BE 0
-- SELECT count(*) FROM public.connection_safety_actions WHERE actor_id <> '00000000-0000-0000-0000-00000000000b'; -- MUST BE 0
-- ROLLBACK;

-- 4. Simulate Account C (unrelated) attempting to read A/B connection & shared entries
-- BEGIN;
-- SET LOCAL role TO authenticated;
-- SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
-- SELECT count(*) FROM public.couple_connections;   -- MUST BE 0
-- SELECT count(*) FROM public.sharing_permissions;  -- MUST BE 0
-- SELECT count(*) FROM public.shared_daily_entries; -- MUST BE 0
-- SELECT count(*) FROM public.care_requests;        -- MUST BE 0
-- SELECT count(*) FROM public.love_notes;           -- MUST BE 0
-- ROLLBACK;

-- 5. Verify period_records overlap & single ongoing constraints reject invalid writes
-- (Run as Owner A)
-- Expected:
--   - Second row with end_date IS NULL raises unique violation on idx_period_records_single_ongoing
--   - Overlapping date range raises exclusion violation on period_records_no_overlap
--   - end_date < start_date raises check violation on period_records_date_order
