-- ============================================================================
-- Luvia V1.1 — Migration 0009: Performance Indexes (Additive, Non-Destructive)
-- Optimizes unread counters, active sharing scope lookups, and daily shares
-- without altering any data, constraints, or RLS policies.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_sharing_permissions_conn_enabled
  ON public.sharing_permissions (connection_id, scope)
  WHERE enabled = true;

CREATE INDEX IF NOT EXISTS idx_love_notes_recipient_unread
  ON public.love_notes (recipient_id)
  WHERE read_at IS NULL AND recipient_hidden_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_id)
  WHERE read_at IS NULL AND status <> 'cancelled';

CREATE INDEX IF NOT EXISTS idx_shared_daily_entries_conn_cat_exp
  ON public.shared_daily_entries (connection_id, category, expires_at DESC)
  WHERE withdrawn_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_care_requests_conn_active
  ON public.care_requests (connection_id, expires_at DESC)
  WHERE withdrawn_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_daily_log_symptoms_log_id
  ON public.daily_log_symptoms (daily_log_id);
