/**
 * SYNTHETIC PREVIEW FIXTURES ONLY — NEVER REAL HEALTH DATA.
 * Used exclusively to demonstrate Phase 0 responsive shells and layout states.
 * Never persisted to Supabase or mixed with real authenticated accounts.
 */

import type { PartnerSummaryDTO } from "@/types/domain";

export const SYNTHETIC_QUOTES = [
  {
    id: "synth-q1",
    title: "Gentle pace",
    body: "Rest is productive too. Give yourself the space you need today.",
  },
  {
    id: "synth-q2",
    title: "Every beginning",
    body: "Every new beginning can happen at your own pace.",
  },
  {
    id: "synth-q3",
    title: "Soft reminder",
    body: "You don't have to do everything today. Be gentle with yourself.",
  },
] as const;

export const SYNTHETIC_PERSONAL_PREVIEW = {
  isSynthetic: true as const,
  nickname: "Sample User",
  cycleState: "learning" as const,
  cycleDay: null,
  statusLabel: "Learning your rhythm",
  estimateSummary: "Add confirmed period starts in Phase 1 to see transparent estimates.",
  rangeLabel: "No estimate yet",
  quote: SYNTHETIC_QUOTES[0],
  quickMoods: ["Calm", "Happy", "Tired", "Low", "Energetic"] as const,
  quickSymptoms: ["Cramps", "Headache", "Bloating", "Fatigue"] as const,
} as const;

export const SYNTHETIC_PARTNER_PREVIEW: PartnerSummaryDTO = {
  connectionId: "synthetic-connection-preview",
  connectedNickname: "Sample Partner",
  status: "active",
  generatedAt: "2026-12-21T07:30:00.000Z",
  sharedWithPermission: true,
  currentPhase: {
    shared: true,
    phase: "follicular",
    isEstimate: true,
    updatedAt: "2026-12-21T07:00:00.000Z",
  },
  cycleDay: null,
  upcomingPeriod: null, // Default-off illustration: shows "Not shared"
  currentPeriod: null,
  calendarSummary: null,
  moodToday: null,
  selectedSymptoms: null,
  careRequest: {
    shared: true,
    selections: ["quality_time"],
    sharedText: "Sample preview: would love a quiet walk this evening.",
    expiresAt: "2026-12-21T18:29:59.000Z",
    updatedAt: "2026-12-21T07:00:00.000Z",
  },
  periodHistory: null,
};

export const SYNTHETIC_SUPPORT_SUGGESTIONS = [
  {
    context: "Wants quality time",
    message: "I'd love to spend a little time with you, if you'd like.",
  },
  {
    context: "No information shared",
    message: "Hope your day is going well. Thinking of you.",
  },
] as const;
