-- ============================================================================
-- Luvia V1.1 — Migration 0003: Luvia Together Tables (8 Tables)
-- Matches PRD §8.2. Unaccepted pending invites live in couple_invites;
-- couple_connections starts at awaiting_owner_approval after partner acceptance.
-- ============================================================================

-- 15. couple_connections
CREATE TABLE IF NOT EXISTS public.couple_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status public.connection_status NOT NULL DEFAULT 'awaiting_owner_approval',
  approved_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  consent_revision INTEGER NOT NULL DEFAULT 1 CHECK (consent_revision >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT couple_connections_no_self CHECK (owner_id <> partner_id)
);

-- MVP: at most ONE live connection per tracker (owner)
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_connections_one_live_owner
  ON public.couple_connections (owner_id)
  WHERE status IN ('awaiting_owner_approval', 'active', 'paused');

-- Prevent duplicate active/pending pairs
CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_connections_unique_live_pair
  ON public.couple_connections (owner_id, partner_id)
  WHERE status IN ('awaiting_owner_approval', 'active', 'paused');

CREATE INDEX IF NOT EXISTS idx_couple_connections_partner
  ON public.couple_connections (partner_id, status);

-- Backfill FK linkage for connection-scoped reminders/notifications
ALTER TABLE public.reminder_preferences
  ADD CONSTRAINT fk_reminder_preferences_connection
  FOREIGN KEY (connection_id) REFERENCES public.couple_connections(id) ON DELETE CASCADE;

ALTER TABLE public.notifications
  ADD CONSTRAINT fk_notifications_connection
  FOREIGN KEY (connection_id) REFERENCES public.couple_connections(id) ON DELETE CASCADE;

-- 16. couple_invites (store SHA-256 token_hash only; single-use, 24h default expiry)
CREATE TABLE IF NOT EXISTS public.couple_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT couple_invites_not_self_accept CHECK (accepted_by IS NULL OR accepted_by <> owner_id)
);

CREATE INDEX IF NOT EXISTS idx_couple_invites_owner
  ON public.couple_invites (owner_id, created_at DESC);

-- 17. sharing_permissions (ALL scopes default FALSE)
CREATE TABLE IF NOT EXISTS public.sharing_permissions (
  connection_id UUID NOT NULL REFERENCES public.couple_connections(id) ON DELETE CASCADE,
  scope public.sharing_scope NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  granted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  consent_version INTEGER NOT NULL DEFAULT 1 CHECK (consent_version >= 1),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (connection_id, scope)
);

-- 18. shared_daily_entries (explicit allowlisted snapshot; NO raw daily_log FK exposed)
CREATE TABLE IF NOT EXISTS public.shared_daily_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.couple_connections(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_date DATE NOT NULL,
  category public.shared_entry_category NOT NULL,
  payload JSONB NOT NULL,
  shared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  withdrawn_at TIMESTAMPTZ,
  CONSTRAINT shared_daily_entries_unique UNIQUE (connection_id, local_date, category),
  CONSTRAINT shared_daily_entries_expiry CHECK (expires_at > shared_at)
);

CREATE INDEX IF NOT EXISTS idx_shared_daily_entries_active
  ON public.shared_daily_entries (connection_id, local_date DESC)
  WHERE withdrawn_at IS NULL;

-- 19. care_requests (one current non-withdrawn request per connection)
CREATE TABLE IF NOT EXISTS public.care_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.couple_connections(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  selections TEXT[] NOT NULL CHECK (cardinality(selections) >= 1),
  shared_text TEXT CHECK (shared_text IS NULL OR char_length(shared_text) <= 280),
  shared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  withdrawn_at TIMESTAMPTZ,
  CONSTRAINT care_requests_expiry CHECK (expires_at > shared_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_care_requests_one_current
  ON public.care_requests (connection_id)
  WHERE withdrawn_at IS NULL;

-- 20. love_notes (plain-text <=500 chars; idempotent; per-party soft hide)
CREATE TABLE IF NOT EXISTS public.love_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.couple_connections(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  sender_hidden_at TIMESTAMPTZ,
  recipient_hidden_at TIMESTAMPTZ,
  idempotency_key TEXT NOT NULL UNIQUE,
  CONSTRAINT love_notes_distinct_participants CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_love_notes_connection_sent
  ON public.love_notes (connection_id, sent_at DESC);

-- 21. connection_audit_logs (metadata ONLY; zero health values)
CREATE TABLE IF NOT EXISTS public.connection_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.couple_connections(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  scope public.sharing_scope,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 22. connection_safety_actions (block/report/mute; private to actor & restricted process)
CREATE TABLE IF NOT EXISTS public.connection_safety_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.couple_connections(id) ON DELETE SET NULL,
  action public.safety_action_type NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('open', 'active', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT connection_safety_no_self CHECK (actor_id <> subject_id)
);

CREATE INDEX IF NOT EXISTS idx_connection_safety_actor_subject
  ON public.connection_safety_actions (actor_id, subject_id, action);

-- updated_at triggers
CREATE TRIGGER trg_couple_connections_updated_at BEFORE UPDATE ON public.couple_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_sharing_permissions_updated_at BEFORE UPDATE ON public.sharing_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
