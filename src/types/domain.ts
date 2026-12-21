/**
 * Luvia V1.1 — Core Domain Types
 * Shared contracts across UI, services, validation, and tests.
 * No real health data or privileged secrets belong here.
 */

export type AppMode = "personal" | "partner";

export type ScreenState = "ready" | "loading" | "empty" | "error" | "offline";

export type CyclePhase =
  | "menstrual"
  | "follicular"
  | "ovulation_estimate"
  | "luteal"
  | "unknown";

export type FlowIntensity = "light" | "medium" | "heavy" | "very_heavy";

export type SymptomStatus = "not_logged" | "none" | "logged";

export type MoodOption =
  | "happy"
  | "calm"
  | "energetic"
  | "emotional"
  | "anxious"
  | "irritable"
  | "sad"
  | "low"
  | "custom";

export type PredictionMode = "active" | "paused";

export type DataSufficiency =
  | "none"
  | "provisional_user_baseline"
  | "one_interval"
  | "two_intervals"
  | "sufficient";

/**
 * Couple Connect lifecycle states (PRD FR-09).
 * Unaccepted `pending` invites live in `couple_invites`.
 * `disconnected` and `blocked` are terminal — fresh invite required to reconnect.
 */
export type ConnectionStatus =
  | "pending"
  | "awaiting_owner_approval"
  | "active"
  | "paused"
  | "cancelled"
  | "expired"
  | "disconnected"
  | "blocked";

/**
 * Independent, deny-by-default partner sharing scopes (PRD FR-10).
 * ALL scopes are disabled (false) by default.
 * Fertility/ovulation dates, pain scores, flow details, and private notes
 * are NEVER part of any sharing scope.
 */
export const SHARING_SCOPES = [
  "current_phase",
  "upcoming_period",
  "current_period",
  "mood_today",
  "selected_symptoms",
  "care_preference",
  "period_history",
] as const;

export type SharingScope = (typeof SHARING_SCOPES)[number];

export type SharingPermissionMap = Record<SharingScope, boolean>;

export const CARE_REQUEST_OPTIONS = [
  "extra_love",
  "someone_to_talk_to",
  "personal_space",
  "comfort_and_care",
  "practical_help",
  "favourite_food",
  "quality_time",
  "doing_great",
] as const;

export type CareRequestOption = (typeof CARE_REQUEST_OPTIONS)[number];

/**
 * Allowlisted Partner Summary DTO (PRD FR-10 / FR-11).
 * Raw personal rows (period_records, daily_logs, notes, pain, flow,
 * fertility/ovulation windows) are structurally excluded from this type.
 */
export interface PartnerSummaryDTO {
  connectionId: string;
  connectedNickname: string;
  status: "active" | "paused";
  generatedAt: string;
  sharedWithPermission: true;
  currentPhase: {
    shared: true;
    phase: Exclude<CyclePhase, "ovulation_estimate">;
    isEstimate: boolean;
    cycleDay?: number;
    updatedAt: string;
  } | null;
  upcomingPeriod: {
    shared: true;
    earliestDate: string;
    latestDate: string;
    approximateDaysUntil?: number;
    isEstimate: true;
    updatedAt: string;
  } | null;
  currentPeriod: {
    shared: true;
    ongoing: boolean;
    updatedAt: string;
  } | null;
  moodToday: {
    shared: true;
    mood: string;
    localDate: string;
    expiresAt: string;
  } | null;
  selectedSymptoms: {
    shared: true;
    symptoms: string[];
    localDate: string;
    expiresAt: string;
  } | null;
  careRequest: {
    shared: true;
    selections: CareRequestOption[];
    sharedText?: string;
    expiresAt: string;
  } | null;
  periodHistory: {
    shared: true;
    dates: Array<{ startDate: string; endDate: string | null }>;
  } | null;
}

export interface ApiErrorPayload {
  code:
    | "BAD_REQUEST"
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "CONFLICT"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";
  message: string;
  fieldErrors?: Record<string, string[]>;
}
