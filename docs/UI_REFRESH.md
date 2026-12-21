# Luvia visual refresh — review branch

Inspired by the supplied Lunari Behance screenshots, not a copy of the kit. Original inline SVG artwork, native emoji and existing Luvia tokens; no image downloads, paid APIs or new dependencies.

- Today: phase-aware care illustration and expressive check-in shortcuts.
- Log: touch-friendly mood, symptom and flow tiles, hydration visualization and quick-add portions, sleep quality input; existing private save and explicit sharing operations retained. Historical date selection fetches that date's actual private record instead of carrying over another date's values.
- Calendar: phase pictograms and clearer future-date guard; recorded versus estimated styling is retained.
- Care: article category illustrations and rose-tinted quote cards.

No schema, partner permissions, authentication, service worker or prediction-model changes. Hydration scale is illustrative, not a health target. New metrics such as weight, BMI, temperature and contraceptive logs are intentionally not included without a separate privacy and medical review.

## Verification required before merging
Run npm ci, npm run typecheck, npm run lint, npm test, npm run test:security, npm run test:e2e, npm run build. Verify 320–430px widths; date switching, save/reload, water increments, explicit mood/symptom sharing, calendar future-date behavior and partner-access regressions using synthetic accounts. The branch was prepared by inspecting GitHub source; runtime/build tests were not executed in the editing environment.

Follow-up: original phase botanical SVG artwork, two decorative partner summary icons (no new shared fields), unsaved-date-switch confirmation, historical share buttons hidden, and a focused UI regression test file. Run the tests before merging.
