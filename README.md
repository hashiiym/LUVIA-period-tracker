# Luvia V1.1 — Love in every phase.

A privacy-first menstrual health and wellness PWA with an optional **Luvia Together** partner experience.

> **Current Stage:** V1.1 P0 & P1 Prototype Complete (Phases 0–7 implemented). Use synthetic test data and complete live A/B/C RLS, clinical, and legal reviews before any public launch.

## Medical Disclaimer

> Luvia provides educational information and estimates based on your recorded data. Predictions may be inaccurate and are not intended for diagnosis, medical treatment or contraception.

## Stack (₹0 Prototype Target)

- **Frontend:** Next.js App Router, React, TypeScript (strict), Tailwind CSS v4, Lucide React
- **Validation:** Zod
- **Backend / Auth / DB:** Supabase (PostgreSQL + Auth + RLS) — configured via `.env.local` starting in Phase 1
- **Testing:** Vitest, Testing Library, Playwright, static security & SQL/RLS checks
- **Hosting target:** Vercel Hobby (eligible non-commercial prototype) + GitHub

## Quick Start

```bash
npm install
cp .env.example .env.local   # fill values only when linking your FREE Supabase dev project
npm run dev
```

## Verification Commands

```bash
npm run typecheck       # strict TypeScript check
npm run lint            # ESLint
npm run test            # Vitest unit tests
npm run test:security   # static secret, UI import, RLS, and RPC checks
npm run build           # production build
npm run test:e2e        # Playwright smoke tests (320px mobile + desktop)
```

## Manual Supabase Dev Setup

1. Create a **separate free development project** on Supabase (synthetic data only).
2. In the SQL Editor (or via Supabase CLI), run migrations `0001` through `0009` in order:
   - `supabase/migrations/0001_extensions_and_enums.sql`
   - `supabase/migrations/0002_personal_and_platform_tables.sql`
   - `supabase/migrations/0003_together_tables.sql`
   - `supabase/migrations/0004_rls_and_policies.sql`
   - `supabase/migrations/0005_protected_rpcs.sql`
   - `supabase/migrations/0006_authenticated_grants.sql`
   - `supabase/migrations/0007_couple_connect_and_messaging.sql`
   - `supabase/migrations/0008_service_role_grants.sql`
   - `supabase/migrations/0009_performance_indexes.sql`
3. Load `supabase/seed.sql` (curated symptoms, wellness messages, and educational Care articles; zero real users).
4. Run `tests/security/rls_verification.sql` to verify RLS is enabled on all tables and `SECURITY DEFINER` RPCs have fixed `search_path`.
5. Copy your project URL and **anon key** into `.env.local` (plus `SUPABASE_SERVICE_ROLE_KEY` and `INVITE_TOKEN_PEPPER` strictly server-side). Never place privileged keys in client code or any `NEXT_PUBLIC_*` variable.

## Documentation

- [docs/PRD.md](docs/PRD.md) — Companion Markdown index to the authoritative `Luvia_PRD_V1.1.pdf`
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — App architecture, routes, mode isolation, and caching
- [docs/DATABASE.md](docs/DATABASE.md) — 22-table PostgreSQL schema, constraints, and RLS matrix
- [docs/SECURITY.md](docs/SECURITY.md) — Security controls, headers, secrets, and threat safeguards
- [docs/PREDICTION_ENGINE.md](docs/PREDICTION_ENGINE.md) — Deterministic local-date prediction rules (Phase 1)
- [docs/TOGETHER.md](docs/TOGETHER.md) — Couple Connect consent, scopes, lifecycle, and revocation
