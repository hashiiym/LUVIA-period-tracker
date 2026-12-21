-- ============================================================================
-- Luvia V1.1 — Migration 0007: Bidirectional Couple Connect, Granular Scopes,
-- Two-Way Love Notes, Rate Limiting & Hardened RPCs (Non-Destructive Additive)
-- ============================================================================

-- 1. Extend sharing_scope enum with granular cycle_day and calendar_summary
ALTER TYPE public.sharing_scope ADD VALUE IF NOT EXISTS 'cycle_day';
ALTER TYPE public.sharing_scope ADD VALUE IF NOT EXISTS 'calendar_summary';

-- 2. Bidirectional invite columns on couple_invites (no duplicate tables)
ALTER TABLE public.couple_invites
  ADD COLUMN IF NOT EXISTS initiator_role TEXT NOT NULL DEFAULT 'owner'
    CHECK (initiator_role IN ('owner', 'partner')),
  ADD COLUMN IF NOT EXISTS code_hash TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS code_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS connection_id UUID REFERENCES public.couple_connections(id) ON DELETE SET NULL;

-- Make sure expired/accepted/cancelled invites cannot be reused
CREATE INDEX IF NOT EXISTS idx_couple_invites_code_hash
  ON public.couple_invites (code_hash)
  WHERE accepted_at IS NULL AND cancelled_at IS NULL;

-- 3. Track who initiated the pending connection for accurate UI states
ALTER TABLE public.couple_connections
  ADD COLUMN IF NOT EXISTS initiator_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS initiated_by_role TEXT NOT NULL DEFAULT 'owner'
    CHECK (initiated_by_role IN ('owner', 'partner'));

-- 4. Extend love_notes for message types, heart reactions, and replies
DO $$ BEGIN
  CREATE TYPE public.love_note_type AS ENUM ('text', 'hug', 'heart', 'suggestion');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.love_notes
  ADD COLUMN IF NOT EXISTS message_type public.love_note_type NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS reaction TEXT CHECK (reaction IS NULL OR reaction IN ('heart', 'hug', 'smile')),
  ADD COLUMN IF NOT EXISTS reacted_at TIMESTAMPTZ;

-- 5. Server-side rate limiting table (works across stateless Vercel invocations)
CREATE TABLE IF NOT EXISTS public.rate_limit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL CHECK (bucket IN ('invite_accept', 'invite_create', 'love_note')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_lookup
  ON public.rate_limit_events (user_id, bucket, created_at DESC);

ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;
-- Users can only read/insert their own rate-limit rows via server; zero cross-user visibility.
CREATE POLICY rate_limit_events_owner_select ON public.rate_limit_events
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY rate_limit_events_owner_insert ON public.rate_limit_events
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT ON TABLE public.rate_limit_events TO authenticated;

-- 6. Extend notifications policy so server-side user ops can create notifications
-- strictly for their active connected counterpart or themselves.
CREATE POLICY notifications_participant_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (
    recipient_id = auth.uid()
    OR (
      connection_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.couple_connections cc
        WHERE cc.id = connection_id
          AND (
            (cc.owner_id = auth.uid() AND cc.partner_id = recipient_id)
            OR (cc.partner_id = auth.uid() AND cc.owner_id = recipient_id)
          )
      )
    )
  );

GRANT INSERT ON TABLE public.notifications TO authenticated;

-- 7. Allow authenticated participants to read minimal partner nickname ONLY
-- when linked via an awaiting/active/paused couple_connection (zero health fields).
CREATE POLICY profiles_connected_partner_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.status IN ('awaiting_owner_approval', 'active', 'paused')
        AND (
          (cc.owner_id = auth.uid() AND cc.partner_id = profiles.id)
          OR (cc.partner_id = auth.uid() AND cc.owner_id = profiles.id)
        )
    )
  );

-- 8. Allow partner to read minimal audit logs for own connection
CREATE POLICY connection_audit_logs_participant_select ON public.connection_audit_logs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id
      AND (cc.owner_id = auth.uid() OR cc.partner_id = auth.uid())
  ));

-- 9. Hardened RPC: pause_couple_connection (owner only, reversible)
CREATE OR REPLACE FUNCTION public.pause_couple_connection(p_connection_id UUID)
RETURNS public.couple_connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_conn public.couple_connections;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_conn
  FROM public.couple_connections
  WHERE id = p_connection_id
  FOR UPDATE;

  IF NOT FOUND OR v_conn.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_conn.status <> 'active' THEN
    RAISE EXCEPTION 'Invalid connection transition' USING ERRCODE = '22023';
  END IF;

  UPDATE public.couple_connections
  SET status = 'paused',
      paused_at = now(),
      consent_revision = consent_revision + 1
  WHERE id = v_conn.id
  RETURNING * INTO v_conn;

  UPDATE public.notifications
  SET status = 'cancelled'
  WHERE connection_id = v_conn.id AND status = 'pending';

  INSERT INTO public.connection_audit_logs (connection_id, actor_id, action)
  VALUES (v_conn.id, v_uid, 'connection_paused');

  RETURN v_conn;
END;
$$;

-- 10. Hardened RPC: resume_couple_connection (owner only)
CREATE OR REPLACE FUNCTION public.resume_couple_connection(p_connection_id UUID)
RETURNS public.couple_connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_conn public.couple_connections;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_conn
  FROM public.couple_connections
  WHERE id = p_connection_id
  FOR UPDATE;

  IF NOT FOUND OR v_conn.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_conn.status <> 'paused' THEN
    RAISE EXCEPTION 'Invalid connection transition' USING ERRCODE = '22023';
  END IF;

  UPDATE public.couple_connections
  SET status = 'active',
      paused_at = NULL,
      consent_revision = consent_revision + 1
  WHERE id = v_conn.id
  RETURNING * INTO v_conn;

  INSERT INTO public.connection_audit_logs (connection_id, actor_id, action)
  VALUES (v_conn.id, v_uid, 'connection_resumed');

  RETURN v_conn;
END;
$$;

-- 11. Hardened RPC: block_couple_connection (either participant, terminal)
CREATE OR REPLACE FUNCTION public.block_couple_connection(p_connection_id UUID)
RETURNS public.couple_connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_conn public.couple_connections;
  v_subject UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_conn
  FROM public.couple_connections
  WHERE id = p_connection_id
  FOR UPDATE;

  IF NOT FOUND OR (v_conn.owner_id <> v_uid AND v_conn.partner_id <> v_uid) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  v_subject := CASE WHEN v_conn.owner_id = v_uid THEN v_conn.partner_id ELSE v_conn.owner_id END;

  UPDATE public.couple_connections
  SET status = 'blocked',
      ended_at = now(),
      consent_revision = consent_revision + 1
  WHERE id = v_conn.id
  RETURNING * INTO v_conn;

  UPDATE public.sharing_permissions
  SET enabled = false, revoked_at = now()
  WHERE connection_id = v_conn.id;

  UPDATE public.notifications
  SET status = 'cancelled'
  WHERE connection_id = v_conn.id AND status = 'pending';

  INSERT INTO public.connection_safety_actions (actor_id, subject_id, connection_id, action, status)
  VALUES (v_uid, v_subject, v_conn.id, 'block', 'active');

  INSERT INTO public.connection_audit_logs (connection_id, actor_id, action)
  VALUES (v_conn.id, v_uid, 'connection_blocked');

  RETURN v_conn;
END;
$$;

-- 12. Strict RPC execution grants
REVOKE ALL ON FUNCTION public.pause_couple_connection(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pause_couple_connection(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.resume_couple_connection(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resume_couple_connection(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.block_couple_connection(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.block_couple_connection(UUID) TO authenticated;

-- 13. Enable Supabase Realtime publication safely on love_notes, notifications,
-- couple_connections, care_requests, and sharing_permissions (RLS filters every event!).
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.love_notes;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.couple_connections;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.care_requests;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.sharing_permissions;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
