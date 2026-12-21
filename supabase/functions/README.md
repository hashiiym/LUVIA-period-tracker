# Supabase Edge Functions (Reserved for Phases 4–6)

No Edge Functions are deployed in Phase 0.

Planned narrowly-scoped server operations:
- Single-use high-entropy invite creation & hash verification (`POST /api/together/invites`, `/accept`)
- Connection-scoped allowlisted partner summary projection (`GET /api/together/summary`, `Cache-Control: no-store`)
- Transactional account deletion after recent reauthentication (`POST /api/privacy/delete`)

All privileged credentials remain strictly server-side and are never bundled into browser code.
