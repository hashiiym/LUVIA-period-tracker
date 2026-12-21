-- ============================================================================
-- Luvia V1.1 — Synthetic Seed Data & Published Educational Care Articles
-- Contains curated symptom catalog, wellness messages, and educational articles.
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

-- P1 Reviewed Educational Care Articles (educational only; no unverified treatments)
INSERT INTO public.wellness_articles (slug, title, summary, content, category, sources, reviewer, reviewed_at, status) VALUES
  (
    'understanding-cycle-variability',
    'Understanding normal cycle variability',
    'Why cycle lengths naturally shift from month to month and why no single number fits everyone.',
    'Menstrual cycles vary widely between adults and even from one month to the next for the same person. Stress, sleep changes, illness, travel, and life stage can all shift timing by several days. A cycle tracker estimates future dates from your past confirmed starts—it is not a guarantee or a medical diagnosis. If your cycles suddenly become much shorter, much longer, or stop unexpectedly, consider speaking with a qualified healthcare professional.',
    'Menstrual health',
    '[{"name":"ACOG — Menstruation in Girls and Adolescents / Adult Cycles","url":"https://www.acog.org/womens-health"},{"name":"NHS — Periods overview","url":"https://www.nhs.uk/conditions/periods/"}]'::jsonb,
    'Editorial baseline (clinical review pending before public launch)',
    '2026-12-21T00:00:00Z',
    'published'
  ),
  (
    'comfort-and-rest-during-cramps',
    'Comfort, rest, and gentle care during cramps',
    'Simple everyday comfort practices such as warmth, hydration, and rest.',
    'Mild to moderate menstrual cramps are common during the first days of bleeding. Gentle comfort measures—such as a warm water bottle or heating pad, resting when needed, light stretching, and staying hydrated—can help many people feel more at ease. Luvia does not prescribe medications or treatments. If pain stops you from doing normal daily activities, worsens over time, or feels unusual for you, consult a healthcare professional.',
    'Discomfort & rest',
    '[{"name":"NHS — Period pain","url":"https://www.nhs.uk/conditions/period-pain/"},{"name":"WHO — Menstrual health","url":"https://www.who.int/health-topics/menstrual-health"}]'::jsonb,
    'Editorial baseline (clinical review pending before public launch)',
    '2026-12-21T00:00:00Z',
    'published'
  ),
  (
    'menstrual-hygiene-basics',
    'Everyday menstrual hygiene basics',
    'Practical, calm hygiene habits for comfort and skin health during your period.',
    'Changing pads, tampons, or menstrual cups at regular intervals helps keep you comfortable and reduces irritation and infection risk. Washing gently with warm water (avoiding scented soaps or douching) supports natural balance. Always wash hands before and after changing products, and choose products that feel comfortable for your flow and daily routine.',
    'Hygiene',
    '[{"name":"WHO — Menstrual hygiene guidance","url":"https://www.who.int/health-topics/menstrual-health"},{"name":"NHS — Periods and hygiene","url":"https://www.nhs.uk/conditions/periods/"}]'::jsonb,
    'Editorial baseline (clinical review pending before public launch)',
    '2026-12-21T00:00:00Z',
    'published'
  ),
  (
    'hydration-and-gentle-movement',
    'Hydration and gentle movement',
    'Listening to your energy levels without pressure or rigid exercise rules.',
    'Drinking enough water throughout the day supports general comfort, energy, and digestion. On lower-energy days, gentle walking, stretching, or simple rest can feel better than high-intensity workouts. There is no requirement to follow a strict phase-based exercise plan—listen to how your body actually feels each day.',
    'Hydration & movement',
    '[{"name":"ACOG — Physical activity and women''s health","url":"https://www.acog.org/womens-health"}]'::jsonb,
    'Editorial baseline (clinical review pending before public launch)',
    '2026-12-21T00:00:00Z',
    'published'
  ),
  (
    'when-to-seek-professional-advice',
    'When to seek professional medical advice',
    'Key signs that merit a calm conversation with a doctor or qualified clinician.',
    'Consider contacting a qualified healthcare professional if you experience very heavy bleeding (for example, soaking through protection every hour for consecutive hours), severe pain that interferes with daily life, bleeding between periods or after sex, dizziness or fainting, fever with pelvic pain, or persistent unexpected changes in your cycle pattern. Luvia is an educational companion and cannot diagnose or treat medical conditions.',
    'When to seek help',
    '[{"name":"NHS — Heavy periods and warning signs","url":"https://www.nhs.uk/conditions/heavy-periods/"},{"name":"ACOG — Abnormal uterine bleeding","url":"https://www.acog.org/womens-health"}]'::jsonb,
    'Editorial baseline (clinical review pending before public launch)',
    '2026-12-21T00:00:00Z',
    'published'
  )
ON CONFLICT (slug) DO NOTHING;
