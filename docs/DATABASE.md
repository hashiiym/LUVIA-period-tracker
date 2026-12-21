# Database Schema & RLS

22 tables total in `supabase/migrations/`:
- `0001_extensions_and_enums.sql` — `pgcrypto`, `btree_gist`, enums, `set_updated_at()`
- `0002_personal_and_platform_tables.sql` — 14 tables (`profiles`, `cycle_preferences`, `period_records`, `daily_logs`, `symptom_catalog`, `daily_log_symptoms`, `predictions`, `wellness_messages`, `favourite_messages`, `wellness_articles`, `reminder_preferences`, `notifications`, `privacy_consents`, `push_subscriptions`)
- `0003_together_tables.sql` — 8 tables (`couple_connections`, `couple_invites`, `sharing_permissions`, `shared_daily_entries`, `care_requests`, `love_notes`, `connection_audit_logs`, `connection_safety_actions`)
- `0004_rls_and_policies.sql` — `ENABLE ROW LEVEL SECURITY` on all 22 tables and owner-only / active-connection-scoped policies
- `0005_protected_rpcs.sql` — hardened `approve_couple_connection` and `disconnect_couple_connection` RPCs

## Key Design Decisions
- Local health days use `DATE`; events use `TIMESTAMPTZ`.
- `period_records` prevents overlaps via `EXCLUDE USING gist` (`btree_gist`) and enforces max one ongoing episode via a partial unique index `WHERE end_date IS NULL`.
- Unaccepted `pending` invitations live in `couple_invites` (SHA-256 `token_hash` only); `couple_connections` begins at `awaiting_owner_approval` with `owner_id <> partner_id`.
- Raw personal health tables grant **zero** access to partners even with an active connection.
- `connection_safety_actions` is visible only to `actor_id` so reported/muted users cannot see actions against them.
