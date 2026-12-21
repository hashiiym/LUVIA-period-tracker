-- ============================================================================
-- Luvia V1.1 — Migration 0002: Personal & Platform Tables (14 Tables)
-- Matches PRD §8.1. All local health days use DATE; event timestamps use TIMESTAMPTZ.
-- ============================================================================

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname TEXT CHECK (nickname IS NULL OR char_length(nickname) <= 40),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT NOT NULL DEFAULT 'en',
  adult_eligible BOOLEAN NOT NULL,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_must_be_adult CHECK (adult_eligible = true)
);

-- 2. cycle_preferences
CREATE TABLE IF NOT EXISTS public.cycle_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  usual_cycle_length SMALLINT CHECK (usual_cycle_length IS NULL OR usual_cycle_length BETWEEN 15 AND 90),
  usual_period_duration SMALLINT CHECK (usual_period_duration IS NULL OR usual_period_duration BETWEEN 1 AND 14),
  regularity public.cycle_regularity,
  goal TEXT CHECK (goal IS NULL OR char_length(goal) <= 80),
  prediction_mode public.prediction_mode NOT NULL DEFAULT 'active',
  show_fertility_estimates BOOLEAN NOT NULL DEFAULT false,
  week_start SMALLINT NOT NULL DEFAULT 1 CHECK (week_start IN (0, 1)),
  source_revision INTEGER NOT NULL DEFAULT 1 CHECK (source_revision >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. period_records (overlap-free inclusive DATE ranges; max 1 ongoing episode)
CREATE TABLE IF NOT EXISTS public.period_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE,
  private_notes TEXT CHECK (private_notes IS NULL OR char_length(private_notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT period_records_date_order CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT period_records_no_overlap EXCLUDE USING gist (
    user_id WITH =,
    daterange(start_date, COALESCE(end_date, 'infinity'::date), '[]') WITH &&
  )
);

CREATE INDEX IF NOT EXISTS idx_period_records_user_start
  ON public.period_records (user_id, start_date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_period_records_single_ongoing
  ON public.period_records (user_id)
  WHERE end_date IS NULL;

-- 4. daily_logs (1 row per user per local calendar date)
CREATE TABLE IF NOT EXISTS public.daily_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  mood public.mood_option,
  mood_custom TEXT CHECK (mood_custom IS NULL OR char_length(mood_custom) <= 40),
  flow public.flow_intensity,
  spotting BOOLEAN NOT NULL DEFAULT false,
  pain SMALLINT CHECK (pain IS NULL OR pain BETWEEN 0 AND 10),
  energy SMALLINT CHECK (energy IS NULL OR energy BETWEEN 1 AND 5),
  sleep_minutes INTEGER CHECK (sleep_minutes IS NULL OR sleep_minutes BETWEEN 0 AND 1440),
  sleep_quality SMALLINT CHECK (sleep_quality IS NULL OR sleep_quality BETWEEN 1 AND 5),
  water_ml INTEGER CHECK (water_ml IS NULL OR water_ml BETWEEN 0 AND 10000),
  activity_minutes INTEGER CHECK (activity_minutes IS NULL OR activity_minutes BETWEEN 0 AND 1440),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 2000),
  symptom_status public.symptom_status NOT NULL DEFAULT 'not_logged',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_logs_unique_user_date UNIQUE (user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date
  ON public.daily_logs (user_id, log_date DESC);

-- 5. symptom_catalog (read-only curated lookup)
CREATE TABLE IF NOT EXISTS public.symptom_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  icon TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);

-- 6. daily_log_symptoms (child table; ownership enforced via parent daily_logs)
CREATE TABLE IF NOT EXISTS public.daily_log_symptoms (
  daily_log_id UUID NOT NULL REFERENCES public.daily_logs(id) ON DELETE CASCADE,
  symptom_id UUID NOT NULL REFERENCES public.symptom_catalog(id) ON DELETE RESTRICT,
  severity SMALLINT CHECK (severity IS NULL OR severity BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (daily_log_id, symptom_id)
);

-- 7. predictions (derived forecasts ONLY; never overwrite historical period_records)
CREATE TABLE IF NOT EXISTS public.predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expected_start_date DATE,
  earliest_start_date DATE,
  latest_start_date DATE,
  estimated_cycle_length SMALLINT,
  estimated_period_duration SMALLINT,
  cycle_day SMALLINT,
  optional_ovulation_date DATE,
  fertile_window_start DATE,
  fertile_window_end DATE,
  data_sufficiency TEXT NOT NULL,
  availability_status TEXT NOT NULL,
  explanation TEXT,
  model_version TEXT NOT NULL,
  source_revision INTEGER NOT NULL CHECK (source_revision >= 1),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT predictions_window_order CHECK (
    earliest_start_date IS NULL
    OR latest_start_date IS NULL
    OR earliest_start_date <= latest_start_date
  )
);

CREATE INDEX IF NOT EXISTS idx_predictions_user_generated
  ON public.predictions (user_id, generated_at DESC);

-- 8. wellness_messages (curated only)
CREATE TABLE IF NOT EXISTS public.wellness_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  phase TEXT,
  mood_category TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. favourite_messages (P1)
CREATE TABLE IF NOT EXISTS public.favourite_messages (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES public.wellness_messages(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, message_id)
);

-- 10. wellness_articles (P1)
CREATE TABLE IF NOT EXISTS public.wellness_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewer TEXT,
  reviewed_at TIMESTAMPTZ,
  status public.article_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. reminder_preferences
CREATE TABLE IF NOT EXISTS public.reminder_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  connection_id UUID,
  time_of_day TIME NOT NULL DEFAULT '09:00',
  lead_days SMALLINT NOT NULL DEFAULT 2 CHECK (lead_days BETWEEN 0 AND 14),
  quiet_start TIME,
  quiet_end TIME,
  enabled BOOLEAN NOT NULL DEFAULT false,
  discreet_mode BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. notifications (strictly NO private health text in payloads)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  status public.notification_status NOT NULL DEFAULT 'pending',
  read_at TIMESTAMPTZ,
  connection_id UUID,
  deduplication_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_scheduled
  ON public.notifications (recipient_id, scheduled_at DESC);

-- 13. privacy_consents
CREATE TABLE IF NOT EXISTS public.privacy_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at TIMESTAMPTZ
);

-- 14. push_subscriptions (optional P1, protected)
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- updated_at triggers
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cycle_preferences_updated_at BEFORE UPDATE ON public.cycle_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_period_records_updated_at BEFORE UPDATE ON public.period_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_daily_logs_updated_at BEFORE UPDATE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_wellness_articles_updated_at BEFORE UPDATE ON public.wellness_articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_reminder_preferences_updated_at BEFORE UPDATE ON public.reminder_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
