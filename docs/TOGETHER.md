# Luvia Together — Consent & Authorization

## Lifecycle States (PRD FR-09)
- `pending` (in `couple_invites`, SHA-256 `token_hash`, 24h expiry, single-use)
- → `awaiting_owner_approval` (zero data access)
- → `active` (owner confirms identity + chooses scopes; **all 7 scopes start OFF**)
- `active ↔ paused` (owner-controlled, reversible)
- Terminal: `cancelled`, `expired`, `disconnected`, `blocked` (fresh invite required to reconnect)

## Default-Off Scopes (PRD FR-10)
1. `current_phase` (generic phase only; no exact ovulation date)
2. `upcoming_period` (estimated range; no fertile window)
3. `current_period` (ongoing flag; no detailed flow)
4. `mood_today` *(per-entry consent, expires end of local day)*
5. `selected_symptoms` *(per-entry consent, expires end of local day)*
6. `care_preference` *(per-entry consent, expiring care request)*
7. `period_history` *(optional date-only, default off)*

## Private By Design (Never Shared)
Fertility/ovulation dates & windows, sexual activity, pregnancy info, full symptom logs, pain scores, detailed flow, sleep/hydration/activity metrics, and personal journal notes.
