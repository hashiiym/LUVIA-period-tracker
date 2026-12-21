-- ============================================================================
-- Luvia V1.1 — Migration 0008: Explicit Grants for `service_role`
-- Required on Supabase projects created with strict default privileges.
-- `service_role` is strictly server-only (NEVER exposed to browser code).
-- `anon` intentionally receives NO table grants.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.cycle_preferences,
  public.period_records,
  public.daily_logs,
  public.daily_log_symptoms,
  public.predictions,
  public.notifications,
  public.privacy_consents,
  public.couple_connections,
  public.couple_invites,
  public.sharing_permissions,
  public.shared_daily_entries,
  public.care_requests,
  public.love_notes,
  public.connection_audit_logs,
  public.connection_safety_actions,
  public.rate_limit_events
TO service_role;

NOTIFY pgrst, 'reload schema';
