-- ============================================================================
-- Luvia V1.1 — Synthetic Seed Data ONLY
-- Contains curated symptom catalog entries and supportive wellness messages.
-- ZERO real users, emails, passwords, or health records.
-- ============================================================================

INSERT INTO public.symptom_catalog (code, name, category, icon, active) VALUES
  ('cramps', 'Cramps', 'pain', 'activity', true),
  ('headache', 'Headache', 'pain', 'brain', true),
  ('bloating', 'Bloating', 'digestive', 'wind', true),
  ('fatigue', 'Fatigue', 'energy', 'battery-low', true),
  ('acne', 'Acne', 'skin', 'sparkles', true),
  ('breast_tenderness', 'Breast tenderness', 'physical', 'heart', true),
  ('back_pain', 'Back pain', 'pain', 'shield', true),
  ('nausea', 'Nausea', 'digestive', 'cloud-drizzle', true),
  ('digestive_discomfort', 'Digestive discomfort', 'digestive', 'circle', true),
  ('cravings', 'Cravings', 'appetite', 'utensils', true),
  ('dizziness', 'Dizziness', 'physical', 'compass', true),
  ('other', 'Other', 'general', 'more-horizontal', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.wellness_messages (title, body, phase, mood_category, language, active) VALUES
  ('Gentle pace', 'Rest is productive too. Give yourself the space you need today.', NULL, 'tired', 'en', true),
  ('Every beginning', 'Every new beginning can happen at your own pace.', 'menstrual', NULL, 'en', true),
  ('Soft reminder', 'You don''t have to do everything today. Be gentle with yourself.', NULL, 'low', 'en', true),
  ('Steady warmth', 'Hope your day is unfolding gently. Take a moment just for you.', NULL, 'neutral', 'en', true)
ON CONFLICT DO NOTHING;
