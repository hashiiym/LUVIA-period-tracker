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
 * ALL 9 scopes are disabled (false) by default.
 * Fertility/ovulation dates, pain scores, flow details, sexual activity,
 * pregnancy data, and private notes are NEVER part of any sharing scope.
 */
export const SHARING_SCOPES = [
  "current_phase",
  "cycle_day",
  "upcoming_period",
  "current_period",
  "calendar_summary",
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

export type LoveNoteType = "text" | "hug" | "heart" | "suggestion";
export type LoveNoteReaction = "heart" | "hug" | "smile";

export interface LoveNoteDTO {
  id: string;
  connectionId: string;
  senderId: string;
  recipientId: string;
  body: string;
  messageType: LoveNoteType;
  sentAt: string;
  readAt: string | null;
  reaction: LoveNoteReaction | null;
  reactedAt: string | null;
  isMine: boolean;
}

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
    updatedAt: string;
  } | null;
  cycleDay: {
    shared: true;
    day: number;
    updatedAt: string;
  } | null;
  upcomingPeriod: {
    shared: true;
    earliestDate: string;
    latestDate: string;
    expectedDate: string;
    approximateDaysUntil: number | null;
    isEstimate: true;
    updatedAt: string;
  } | null;
  currentPeriod: {
    shared: true;
    ongoing: boolean;
    updatedAt: string;
  } | null;
  calendarSummary: {
    shared: true;
    recentRanges: Array<{ startDate: string; endDate: string | null }>;
    estimatedWindow: { earliestDate: string; latestDate: string } | null;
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
    updatedAt: string;
  } | null;
  periodHistory: {
    shared: true;
    completedCycles: number;
    averageCycleLength: number | null;
    averagePeriodDuration: number | null;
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
