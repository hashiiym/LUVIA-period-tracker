# Luvia V1.1 — Product Requirements Baseline (Companion Index)

> **Primary Source:** `../Luvia_PRD_V1.1.pdf` (18 pages, V1.1, dated 21 December 2026 — Supersedes V1.0).
> This Markdown file provides a concise, git-friendly engineering reference mirroring the PDF without altering any requirement.

## Vision & Pillars
- **Personal experience:** Track your cycle. Understand your body. Care for yourself.
- **Luvia Together:** Two hearts. Every phase. Help partners communicate, understand and support one another.
- **Pillars:** Track · Understand · Care · Connect · Protect.
- **Adults only (18+)** for MVP. Solo users get the complete core app without creating a connection.

## Key P0 Scope (FR-01 to FR-15)
- **FR-01 Auth:** Supabase Auth (email/password, recovery, optional Google after verification), adult eligibility & privacy acknowledgement, no DOB/photo required, isolated synthetic preview.
- **FR-02 Onboarding & Today:** Skippable steps, "I don't know" options, learning state (never hard-code 28 days).
- **FR-03 Period records:** Inclusive local `DATE` ranges, spotting separate, DB-enforced no-overlap & single ongoing episode.
- **FR-04 Calendar & phases:** Non-colour patterns/labels + colour, next estimated cycle only in MVP, never mark safe days.
- **FR-05 Daily log:** 1 row/user/local date, all metrics optional, never shared automatically.
- **FR-06 Insights:** Descriptive stats from confirmed history only; missing days ≠ symptom-free.
- **FR-07 Care:** Curated messages (P0); reviewed article library with sources/reviewer/date (P1).
- **FR-08 Settings & data controls:** Discreet reminders, CSV/JSON export, account deletion with recent reauth.
- **FR-09 – FR-15 Luvia Together:** Single-use hashed invite (24h), mutual approval, 7 independent deny-by-default scopes, per-entry daily sharing expiring end-of-local-day, plain-text Love Notes (≤500 chars), instant revocation/disconnect/block, zero fertility/ovulation/private-note exposure.

## Design System
- Palette: `#850E35` (Deep Love), `#EE6983` (Rose Bloom), `#FFC4C4` (Soft Embrace), `#FFF5E4` (Warm Care), `#FFFCFA` (Surface), `#301C25` (Ink), `#75636B` / `#69575F` (Muted, contrast-verified), `#EEDFE3` (Border), `#B7A1CF` (Lavender), `#C8A46A` (Gold), `#91B4A1` (Sage).
- Fonts: `Manrope` (UI, `tabular-nums`), `DM Serif Display` (brand/quotes).
- Icons: Lucide outline. Touch targets ≥ `44 × 44 px`. Width `320px+` without horizontal overflow.

## Phase Roadmap
- **0 — Foundation** *(done)*
- **1 — Core tracking** *(done)*
- **2 — Wellness** *(done)*
- **3 — Insights** *(done)*
- **4 — Together** *(done)*
- **5 — Care connection** *(done)*
- **6 — PWA & privacy** *(done)*
- **7 — QA & prototype release baseline** *(done; clinical/legal/live A/B/C reviews required before public launch)*
