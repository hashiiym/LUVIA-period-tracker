-- ============================================================================
-- Luvia V1.1 — Migration 0006: Least-Privilege Table Grants for `authenticated`
-- Matches PRD §8.3 Authorization Matrix.
-- RLS policies in 0004_rls_and_policies.sql still enforce row-level ownership
-- and active-connection consent on every single query.
-- `anon` intentionally receives NO table grants.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated;

-- Personal & platform tables (full owner CRUD governed by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.cycle_preferences,
  public.period_records,
  public.daily_logs,
  public.daily_log_symptoms,
  public.favourite_messages,
  public.reminder_preferences,
  public.push_subscriptions
TO authenticated;

-- Predictions: owner reads, refreshes, deletes
GRANT SELECT, INSERT, DELETE ON TABLE public.predictions TO authenticated;

-- Privacy consents: owner reads, records, withdraws (never hard-deleted via client)
GRANT SELECT, INSERT, UPDATE ON TABLE public.privacy_consents TO authenticated;

-- Notifications: recipient reads and marks read/dismissed
GRANT SELECT, UPDATE ON TABLE public.notifications TO authenticated;

-- Read-only curated catalogs
GRANT SELECT ON TABLE
  public.symptom_catalog,
  public.wellness_messages,
  public.wellness_articles
TO authenticated;

-- Luvia Together tables (least privilege; privileged transitions stay in RPCs)
GRANT SELECT ON TABLE
  public.couple_connections,
  public.couple_invites,
  public.connection_audit_logs
TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.sharing_permissions TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.shared_daily_entries,
  public.care_requests
TO authenticated;

GRANT SELECT, UPDATE ON TABLE public.love_notes TO authenticated;

GRANT SELECT, INSERT ON TABLE public.connection_safety_actions TO authenticated;

-- Ensure PostgREST refreshes schema & privileges immediately
NOTIFY pgrst, 'reload schema';
