-- ============================================================================
-- Luvia V1.1 — Migration 0001: Extensions & Enum Types
-- Development baseline ONLY. Review & run against a non-production dev project
-- with synthetic data before enabling any authenticated app traffic.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$ BEGIN
  CREATE TYPE public.flow_intensity AS ENUM ('light', 'medium', 'heavy', 'very_heavy');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.symptom_status AS ENUM ('not_logged', 'none', 'logged');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.mood_option AS ENUM (
    'happy', 'calm', 'energetic', 'emotional', 'anxious',
    'irritable', 'sad', 'low', 'custom'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.prediction_mode AS ENUM ('active', 'paused');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.cycle_regularity AS ENUM (
    'regular', 'somewhat_irregular', 'irregular', 'unknown'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.connection_status AS ENUM (
    'awaiting_owner_approval', 'active', 'paused',
    'cancelled', 'expired', 'disconnected', 'blocked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.sharing_scope AS ENUM (
    'current_phase',
    'upcoming_period',
    'current_period',
    'mood_today',
    'selected_symptoms',
    'care_preference',
    'period_history'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.shared_entry_category AS ENUM ('mood', 'symptoms');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_status AS ENUM ('pending', 'delivered', 'cancelled', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.safety_action_type AS ENUM ('block', 'report', 'mute');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.article_status AS ENUM ('draft', 'reviewed', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Shared updated_at trigger function (fixed search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
