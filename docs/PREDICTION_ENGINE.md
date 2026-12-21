# Prediction Engine — Deterministic Baseline (Planned Phase 1)

Phase 0 includes only local-date stubs (`src/lib/cycle-engine/local-date.ts`) and UI learning states. No 28-day defaults or fabricated probabilities are used.

## Baseline Definitions (PRD §4)
- **Cycle length:** Calendar days between consecutive confirmed period starts (local `DATE`, not UTC ms).
- **Period duration:** Inclusive days from `start_date` to `end_date`.
- **Cycle day:** Days since latest confirmed start + 1.
- **Estimated cycle length:** Rounded arithmetic mean of up to 6 recent eligible completed intervals.
- **Uncertainty margin:**
  - `≥ 3` eligible intervals: `max(2, rounded sample SD)`
  - `2` eligible intervals: `max(5, rounded sample SD)`
  - `1` interval: `5 days`
  - `0` intervals: provisional user-provided baseline (margin `≥ 5 days`) ONLY if a confirmed start exists; otherwise learning state.
- **Ovulation / fertile window:** Optional, **personal-only**, disabled by default, requires ≥3 eligible intervals and no gaps; **permanently excluded from partner payloads**.
