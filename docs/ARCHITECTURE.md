# Architecture

## Layering
`UI (Server & Client Components) → validated service/feature contracts → user-scoped Supabase PostgreSQL with RLS → pure domain engine → UI`

For Partner Mode:
`Authenticated request → active connection + enabled scope + per-entry consent check → allowlisted PartnerSummaryDTO → Cache-Control: private, no-store`

## Route Isolation
- **Marketing:** `/`
- **Auth scaffolds:** `/login`, `/register`, `/recover`
- **Onboarding scaffold:** `/onboarding`
- **Personal Mode (5-item bottom bar):** `/today`, `/calendar`, `/log`, `/insights`, `/care`, plus `/together` and `/settings`
- **Partner Mode (4-item bottom bar):** `/partner/today`, `/partner/cycle`, `/partner/care`, `/partner/love`, plus `/partner/settings`
- **API:** `/api/health` (liveness only)

## Mode Switching & Cache Isolation
`ModeSwitcher` invokes `clearPrivateClientCaches()` before navigating between Personal and Partner modes. Partner health summaries are never persisted in `localStorage`, `sessionStorage`, IndexedDB, or service worker caches. Middleware attaches `no-store` headers on every private/personal/partner/api route.
