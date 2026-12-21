-- ============================================================================
-- Luvia V1.1 — Migration 0004: Row Level Security & Authorization Policies
-- Matches PRD §8.3 Authorization Matrix.
-- EVERY table enables RLS before exposure. Raw health tables remain OWNER-ONLY.
-- ============================================================================

-- Enable RLS on all 22 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cycle_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.period_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.symptom_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_log_symptoms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourite_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wellness_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sharing_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_daily_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.love_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_safety_actions ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Personal & Platform Tables — OWNER-ONLY (zero partner access)
-- ----------------------------------------------------------------------------

-- 1. profiles
CREATE POLICY profiles_owner_select ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY profiles_owner_insert ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid() AND adult_eligible = true);
CREATE POLICY profiles_owner_update ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY profiles_owner_delete ON public.profiles
  FOR DELETE TO authenticated USING (id = auth.uid());

-- 2. cycle_preferences
CREATE POLICY cycle_preferences_owner_select ON public.cycle_preferences
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY cycle_preferences_owner_insert ON public.cycle_preferences
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY cycle_preferences_owner_update ON public.cycle_preferences
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY cycle_preferences_owner_delete ON public.cycle_preferences
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 3. period_records (strictly owner-only)
CREATE POLICY period_records_owner_select ON public.period_records
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY period_records_owner_insert ON public.period_records
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY period_records_owner_update ON public.period_records
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY period_records_owner_delete ON public.period_records
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 4. daily_logs (strictly owner-only)
CREATE POLICY daily_logs_owner_select ON public.daily_logs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY daily_logs_owner_insert ON public.daily_logs
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY daily_logs_owner_update ON public.daily_logs
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY daily_logs_owner_delete ON public.daily_logs
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 5. symptom_catalog (authenticated read-only)
CREATE POLICY symptom_catalog_auth_select ON public.symptom_catalog
  FOR SELECT TO authenticated USING (active = true);

-- 6. daily_log_symptoms (ownership enforced via parent daily_logs row)
CREATE POLICY daily_log_symptoms_owner_select ON public.daily_log_symptoms
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.daily_logs dl
    WHERE dl.id = daily_log_id AND dl.user_id = auth.uid()
  ));
CREATE POLICY daily_log_symptoms_owner_insert ON public.daily_log_symptoms
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.daily_logs dl
    WHERE dl.id = daily_log_id AND dl.user_id = auth.uid()
  ));
CREATE POLICY daily_log_symptoms_owner_update ON public.daily_log_symptoms
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.daily_logs dl
    WHERE dl.id = daily_log_id AND dl.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.daily_logs dl
    WHERE dl.id = daily_log_id AND dl.user_id = auth.uid()
  ));
CREATE POLICY daily_log_symptoms_owner_delete ON public.daily_log_symptoms
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.daily_logs dl
    WHERE dl.id = daily_log_id AND dl.user_id = auth.uid()
  ));

-- 7. predictions (strictly owner-only)
CREATE POLICY predictions_owner_select ON public.predictions
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY predictions_owner_insert ON public.predictions
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY predictions_owner_delete ON public.predictions
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- 8. wellness_messages (authenticated read-only)
CREATE POLICY wellness_messages_auth_select ON public.wellness_messages
  FOR SELECT TO authenticated USING (active = true);

-- 9. favourite_messages (owner-only)
CREATE POLICY favourite_messages_owner_all ON public.favourite_messages
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 10. wellness_articles (published read-only)
CREATE POLICY wellness_articles_auth_select ON public.wellness_articles
  FOR SELECT TO authenticated USING (status = 'published');

-- 11. reminder_preferences (owner-only)
CREATE POLICY reminder_preferences_owner_all ON public.reminder_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 12. notifications (recipient read/acknowledge only)
CREATE POLICY notifications_recipient_select ON public.notifications
  FOR SELECT TO authenticated USING (recipient_id = auth.uid());
CREATE POLICY notifications_recipient_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- 13. privacy_consents (owner select/insert/withdraw)
CREATE POLICY privacy_consents_owner_select ON public.privacy_consents
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY privacy_consents_owner_insert ON public.privacy_consents
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY privacy_consents_owner_update ON public.privacy_consents
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 14. push_subscriptions (owner-only)
CREATE POLICY push_subscriptions_owner_all ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Together Tables — Strict Deny-By-Default, Active-Connection Scoped
-- ----------------------------------------------------------------------------

-- 15. couple_connections (participants read own relationship only; writes via protected RPCs)
CREATE POLICY couple_connections_participant_select ON public.couple_connections
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR partner_id = auth.uid());

-- 16. couple_invites (owner reads own invites only; recipient uses protected RPC)
CREATE POLICY couple_invites_owner_select ON public.couple_invites
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- 17. sharing_permissions (owner manages own; partner reads enabled scopes on active connection)
CREATE POLICY sharing_permissions_owner_select ON public.sharing_permissions
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
  ));

CREATE POLICY sharing_permissions_partner_select_enabled ON public.sharing_permissions
  FOR SELECT TO authenticated
  USING (
    enabled = true
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.id = connection_id
        AND cc.partner_id = auth.uid()
        AND cc.status = 'active'
    )
  );

CREATE POLICY sharing_permissions_owner_insert ON public.sharing_permissions
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
  ));

CREATE POLICY sharing_permissions_owner_update ON public.sharing_permissions
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
  ));

-- 18. shared_daily_entries (owner CRUD; partner read ONLY when active + scope enabled + unexpired)
CREATE POLICY shared_daily_entries_owner_all ON public.shared_daily_entries
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
    )
  );

CREATE POLICY shared_daily_entries_partner_select ON public.shared_daily_entries
  FOR SELECT TO authenticated
  USING (
    withdrawn_at IS NULL
    AND expires_at > now()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      JOIN public.sharing_permissions sp ON sp.connection_id = cc.id
      WHERE cc.id = shared_daily_entries.connection_id
        AND cc.partner_id = auth.uid()
        AND cc.status = 'active'
        AND sp.enabled = true
        AND (
          (shared_daily_entries.category = 'mood' AND sp.scope = 'mood_today')
          OR (shared_daily_entries.category = 'symptoms' AND sp.scope = 'selected_symptoms')
        )
    )
  );

-- 19. care_requests (owner CRUD; partner read ONLY when active + care_preference enabled + unexpired)
CREATE POLICY care_requests_owner_all ON public.care_requests
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
    )
  );

CREATE POLICY care_requests_partner_select ON public.care_requests
  FOR SELECT TO authenticated
  USING (
    withdrawn_at IS NULL
    AND expires_at > now()
    AND EXISTS (
      SELECT 1 FROM public.couple_connections cc
      JOIN public.sharing_permissions sp ON sp.connection_id = cc.id
      WHERE cc.id = care_requests.connection_id
        AND cc.partner_id = auth.uid()
        AND cc.status = 'active'
        AND sp.scope = 'care_preference'
        AND sp.enabled = true
    )
  );

-- 20. love_notes (participants read non-hidden own notes; insert via protected RPC/server)
CREATE POLICY love_notes_participant_select ON public.love_notes
  FOR SELECT TO authenticated
  USING (
    (sender_id = auth.uid() AND sender_hidden_at IS NULL)
    OR (recipient_id = auth.uid() AND recipient_hidden_at IS NULL)
  );

CREATE POLICY love_notes_participant_update ON public.love_notes
  FOR UPDATE TO authenticated
  USING (sender_id = auth.uid() OR recipient_id = auth.uid())
  WITH CHECK (sender_id = auth.uid() OR recipient_id = auth.uid());

-- 21. connection_audit_logs (owner reads metadata only; zero direct client writes)
CREATE POLICY connection_audit_logs_owner_select ON public.connection_audit_logs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.couple_connections cc
    WHERE cc.id = connection_id AND cc.owner_id = auth.uid()
  ));

-- 22. connection_safety_actions (actor-only; target CANNOT see reports/mutes)
CREATE POLICY connection_safety_actions_actor_select ON public.connection_safety_actions
  FOR SELECT TO authenticated USING (actor_id = auth.uid());

CREATE POLICY connection_safety_actions_actor_insert ON public.connection_safety_actions
  FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid() AND actor_id <> subject_id);
