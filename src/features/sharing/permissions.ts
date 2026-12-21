/**
 * Luvia V1.1 — Couple Connect Deny-By-Default Sharing Permissions (PRD FR-10)
 * ALL partner sharing scopes MUST default to `false`.
 */

import {
  SHARING_SCOPES,
  type PartnerSummaryDTO,
  type SharingPermissionMap,
  type SharingScope,
} from "@/types/domain";

export interface ScopeMetadata {
  scope: SharingScope;
  label: string;
  description: string;
  requiresPerEntryConsent: boolean;
  optionalDeferred?: boolean;
}

export const SHARING_SCOPE_METADATA: Record<SharingScope, ScopeMetadata> = {
  current_phase: {
    scope: "current_phase",
    label: "Current phase",
    description:
      "Generic current phase (estimated or recorded). Cycle day only if separately previewed. No exact ovulation date.",
    requiresPerEntryConsent: false,
  },
  upcoming_period: {
    scope: "upcoming_period",
    label: "Upcoming period",
    description:
      "Estimated date range and optional approximate countdown. No fertile-window data.",
    requiresPerEntryConsent: false,
  },
  current_period: {
    scope: "current_period",
    label: "Current period",
    description: "Owner-approved ongoing-period status only. No detailed flow.",
    requiresPerEntryConsent: false,
  },
  mood_today: {
    scope: "mood_today",
    label: "Mood today",
    description:
      "Only the mood explicitly selected and shared for today, expiring at the end of your local day.",
    requiresPerEntryConsent: true,
  },
  selected_symptoms: {
    scope: "selected_symptoms",
    label: "Selected symptoms",
    description:
      "Only explicitly selected symptom names for today. No notes or severity by default.",
    requiresPerEntryConsent: true,
  },
  care_preference: {
    scope: "care_preference",
    label: "Care preference",
    description: "Selected support requests and optional deliberately shared short text.",
    requiresPerEntryConsent: true,
  },
  period_history: {
    scope: "period_history",
    label: "Period history (optional)",
    description:
      "Date-only confirmed history, separately consented and optional. Not needed for partner support.",
    requiresPerEntryConsent: false,
    optionalDeferred: true,
  },
};

/**
 * Returns a fresh map with every single scope disabled (false).
 */
export function createDefaultSharingPermissions(): SharingPermissionMap {
  return SHARING_SCOPES.reduce<SharingPermissionMap>(
    (acc, scope) => {
      acc[scope] = false;
      return acc;
    },
    {} as SharingPermissionMap,
  );
}

/**
 * Defensive allowlist projection ensuring revoked/disabled scopes
 * can NEVER remain in a serialized partner summary DTO.
 */
export function projectPartnerSummary(
  source: PartnerSummaryDTO,
  permissions: SharingPermissionMap,
): PartnerSummaryDTO {
  return {
    connectionId: source.connectionId,
    connectedNickname: source.connectedNickname,
    status: source.status,
    generatedAt: source.generatedAt,
    sharedWithPermission: true,
    currentPhase: permissions.current_phase ? source.currentPhase : null,
    upcomingPeriod: permissions.upcoming_period ? source.upcomingPeriod : null,
    currentPeriod: permissions.current_period ? source.currentPeriod : null,
    moodToday: permissions.mood_today ? source.moodToday : null,
    selectedSymptoms: permissions.selected_symptoms ? source.selectedSymptoms : null,
    careRequest: permissions.care_preference ? source.careRequest : null,
    periodHistory: permissions.period_history ? source.periodHistory : null,
  };
}

/**
 * Private-by-design fields that MUST NEVER appear in any partner payload.
 */
export const FORBIDDEN_PARTNER_FIELDS = [
  "ovulation",
  "optional_ovulation_date",
  "fertile_window",
  "fertile_window_start",
  "fertile_window_end",
  "private_notes",
  "notes",
  "pain",
  "flow",
  "spotting",
  "sleep_minutes",
  "sexual_activity",
  "pregnancy",
] as const;

export const REPRODUCTIVE_TIMING_CONSENT_WARNING =
  "Generic cycle phase information can still indirectly indicate reproductive timing. Only share scopes you feel comfortable sharing; you can pause or revoke access at any time.";
