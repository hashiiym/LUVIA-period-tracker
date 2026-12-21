# Security & Privacy Controls

## Phase 0 Controls Implemented
- Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) and Zod env validation.
- Server-only secrets guarded (`getServerOnlySecret` throws if called in browser; `src/lib/supabase/admin.ts` prohibited from UI).
- Security HTTP headers in `next.config.ts`: CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- `Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0` on all private/personal/partner/api paths.
- Zero `dangerouslySetInnerHTML` in UI code.
- `ENABLE ROW LEVEL SECURITY` on all 22 tables; fixed `SET search_path = public, pg_temp` and revoked `PUBLIC`/`anon` grants on `SECURITY DEFINER` RPCs.
- Static security check (`npm run test:security`) and adversarial SQL script (`tests/security/rls_verification.sql`).

## Ongoing Requirements (Phases 1–7)
- Live A/B/C adversarial RLS tests before enabling Partner Mode in any public build.
- No health values in URLs, logs, errors, notifications, or external AI services.
- Recent reauthentication before destructive account deletion.
- Formal threat model, backup/retention policy, abuse escalation flow, clinical review, and applicable Indian data protection legal review prior to public launch.
