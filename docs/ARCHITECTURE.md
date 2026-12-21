# Architecture

## Layering
`UI (Server & Client Components) → validated service/feature contracts → user-scoped Supabase PostgreSQL with RLS → pure domain engine → UI`

For Partner Mode:
`Authenticated request → active connection + enabled scope + per-entry consent check → allowlisted PartnerSummaryDTO → Cache-Control: private, no-store`

## Route Isolation
- **Marketing & Legal:** `/`, `/privacy`
- **Auth:** `/login`, `/register`, `/recover`, `/reset-password`, `/auth/callback`
- **Onboarding:** `/onboarding`
- **Personal Mode (5-item bottom bar):** `/today`, `/calendar`, `/log`, `/insights`, `/care`, plus `/together` and `/settings`
- **Partner Mode (4-item bottom bar):** `/partner/today`, `/partner/cycle`, `/partner/care`, `/partner/love`, plus `/partner/settings`
- **API:** `/api/health`, `/api/auth/*`, `/api/onboarding`, `/api/periods*`, `/api/predictions`, `/api/preferences`, `/api/logs`, `/api/symptoms`, `/api/insights`, `/api/wellness/favourites`, `/api/reminders`, `/api/notifications`, `/api/privacy/*`, `/api/together/*`

## Mode Switching & Cache Isolation
`ModeSwitcher` invokes `clearPrivateClientCaches()` before navigating between Personal and Partner modes. Partner health summaries are never persisted in `localStorage`, `sessionStorage`, IndexedDB, or service worker caches. Middleware attaches `no-store` headers on every private/personal/partner/api route.
