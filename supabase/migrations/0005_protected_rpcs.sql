-- ============================================================================
-- Luvia V1.1 — Migration 0005: Hardened Protected RPCs (Scaffold)
-- All privileged functions:
--   - SET search_path = public, pg_temp
--   - Explicitly verify auth.uid() IS NOT NULL
--   - Derive actor/participant identities server-side
--   - Use FOR UPDATE locks against concurrent race conditions
--   - REVOKE EXECUTE FROM PUBLIC / anon
-- ============================================================================

-- Atomic owner approval of an awaiting connection; initializes ALL 7 scopes to FALSE.
CREATE OR REPLACE FUNCTION public.approve_couple_connection(p_connection_id UUID)
RETURNS public.couple_connections
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_conn public.couple_connections;
  v_scope public.sharing_scope;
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

  IF v_conn.status <> 'awaiting_owner_approval' THEN
    RAISE EXCEPTION 'Invalid connection transition' USING ERRCODE = '22023';
  END IF;

  -- Ensure all 7 scopes exist and remain FALSE by default until explicitly enabled.
  FOREACH v_scope IN ARRAY enum_range(NULL::public.sharing_scope) LOOP
    INSERT INTO public.sharing_permissions (connection_id, scope, enabled, consent_version)
    VALUES (v_conn.id, v_scope, false, 1)
    ON CONFLICT (connection_id, scope) DO UPDATE
      SET enabled = false, revoked_at = now();
  END LOOP;

  UPDATE public.couple_connections
  SET status = 'active',
      approved_at = now(),
      consent_revision = consent_revision + 1
  WHERE id = v_conn.id
  RETURNING * INTO v_conn;

  INSERT INTO public.connection_audit_logs (connection_id, actor_id, action)
  VALUES (v_conn.id, v_uid, 'connection_approved');

  RETURN v_conn;
END;
$$;

-- Immediate terminal disconnect by either participant (no partner approval required).
CREATE OR REPLACE FUNCTION public.disconnect_couple_connection(p_connection_id UUID)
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

  IF NOT FOUND OR (v_conn.owner_id <> v_uid AND v_conn.partner_id <> v_uid) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_conn.status IN ('disconnected', 'blocked', 'cancelled', 'expired') THEN
    RETURN v_conn;
  END IF;

  UPDATE public.couple_connections
  SET status = 'disconnected',
      ended_at = now(),
      consent_revision = consent_revision + 1
  WHERE id = v_conn.id
  RETURNING * INTO v_conn;

  -- Immediately disable all scopes & cancel pending connection-scoped notifications.
  UPDATE public.sharing_permissions
  SET enabled = false, revoked_at = now()
  WHERE connection_id = v_conn.id;

  UPDATE public.notifications
  SET status = 'cancelled'
  WHERE connection_id = v_conn.id AND status = 'pending';

  INSERT INTO public.connection_audit_logs (connection_id, actor_id, action)
  VALUES (v_conn.id, v_uid, 'connection_disconnected');

  RETURN v_conn;
END;
$$;

-- Strict execution grants
REVOKE ALL ON FUNCTION public.approve_couple_connection(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_couple_connection(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.approve_couple_connection(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.disconnect_couple_connection(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.disconnect_couple_connection(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.disconnect_couple_connection(UUID) TO authenticated;
