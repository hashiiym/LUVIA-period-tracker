/**
 * Luvia V1.1 — Deterministic Prediction Engine (PRD §4)
 *
 * Strict rules:
 * - Pure TypeScript domain functions using local YYYY-MM-DD calendar dates.
 * - Zero LLMs, zero paid APIs, zero invented probabilities, zero hard-coded 28-day defaults.
 * - Model-versioned outputs ("luvia-det-v1").
 * - Uncertainty window is a heuristic range, NOT a calibrated confidence interval.
 * - Overdue periods NEVER automatically create a new cycle.
 * - Optional ovulation & fertile-window estimates are PERSONAL-ONLY, disabled by default,
 *   and suppressed when history is insufficient, gapped, irregular, or paused.
 */

import type {
  CyclePhase,
  DataSufficiency,
  PredictionMode,
} from "@/types/domain";
import { addLocalDays, daysBetweenLocalDates } from "./local-date";

export const PREDICTION_MODEL_VERSION = "luvia-det-v1" as const;

export interface PeriodEpisodeInput {
  id: string;
  startDate: string;
  endDate: string | null;
}

export interface PredictionEngineInput {
  episodes: readonly PeriodEpisodeInput[];
  today: string;
  usualCycleLength?: number | null;
  usualPeriodDuration?: number | null;
  regularity?: "regular" | "somewhat_irregular" | "irregular" | "unknown" | null;
  predictionMode?: PredictionMode;
  showFertilityEstimates?: boolean;
}

export type PredictionAvailabilityStatus =
  | "insufficient_data"
  | "paused"
  | "ongoing"
  | "upcoming"
  | "due_window"
  | "overdue";

export interface GapFlag {
  fromStartDate: string;
  toStartDate: string;
  intervalDays: number;
  reason: "very_short" | "possible_gap";
}

export interface PredictionResult {
  modelVersion: typeof PREDICTION_MODEL_VERSION;
  availabilityStatus: PredictionAvailabilityStatus;
  dataSufficiency: DataSufficiency;
  cycleDay: number | null;
  isOngoingPeriod: boolean;
  ongoingEpisodeId: string | null;
  latestConfirmedStartDate: string | null;
  latestStartDate: string | null;
  completedIntervalCount: number;
  eligibleIntervals: number[];
  flaggedGaps: GapFlag[];
  estimatedCycleLength: number | null;
  estimatedPeriodDuration: number | null;
  durationIsProvisional: boolean;
  uncertaintyMarginDays: number | null;
  expectedStartDate: string | null;
  earliestStartDate: string | null;
  daysUntilExpectedStart: number | null;
  estimatedPhase: CyclePhase;
  phaseIsEstimate: boolean;
  /** Personal-only optional approximation; NEVER include in partner payloads. */
  optionalOvulationDate: string | null;
  fertileWindowStart: string | null;
  fertileWindowEnd: string | null;
  explanation: string;
}

const MIN_ELIGIBLE_INTERVAL = 15;
const MAX_ELIGIBLE_INTERVAL = 60;
const MAX_RECENT_INTERVALS = 6;
const MAX_RECENT_DURATIONS = 6;

function sampleStandardDeviation(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function roundMean(values: readonly number[]): number {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Math.round(mean);
}

export function computePrediction(input: PredictionEngineInput): PredictionResult {
  const predictionMode = input.predictionMode ?? "active";
  const showFertilityEstimates = input.showFertilityEstimates ?? false;

  // Sort confirmed episodes ascending by start_date (ignore future starts).
  const sortedEpisodes = [...input.episodes]
    .filter((ep) => daysBetweenLocalDates(ep.startDate, input.today) >= 0)
    .sort((a, b) => daysBetweenLocalDates(b.startDate, a.startDate));

  const ongoingEpisode =
    [...sortedEpisodes].reverse().find((ep) => ep.endDate === null) ?? null;

  const latestEpisode = sortedEpisodes.at(-1) ?? null;

  // No confirmed history at all → honest learning state.
  if (!latestEpisode) {
    return {
      modelVersion: PREDICTION_MODEL_VERSION,
      availabilityStatus: predictionMode === "paused" ? "paused" : "insufficient_data",
      dataSufficiency: "none",
      cycleDay: null,
      isOngoingPeriod: false,
      ongoingEpisodeId: null,
      latestConfirmedStartDate: null,
      latestStartDate: null,
      completedIntervalCount: 0,
      eligibleIntervals: [],
      flaggedGaps: [],
      estimatedCycleLength: null,
      estimatedPeriodDuration: input.usualPeriodDuration ?? null,
      durationIsProvisional: Boolean(input.usualPeriodDuration),
      uncertaintyMarginDays: null,
      expectedStartDate: null,
      earliestStartDate: null,
      daysUntilExpectedStart: null,
      estimatedPhase: "unknown",
      phaseIsEstimate: false,
      optionalOvulationDate: null,
      fertileWindowStart: null,
      fertileWindowEnd: null,
      explanation:
        predictionMode === "paused"
          ? "Predictions are paused. You can resume anytime in Settings."
          : "Add your first confirmed period start date to begin learning your cycle rhythm.",
    };
  }

  const cycleDay = daysBetweenLocalDates(latestEpisode.startDate, input.today) + 1;

  // Compute consecutive cycle intervals & flag suspiciously short/long gaps.
  const allIntervals: number[] = [];
  const flaggedGaps: GapFlag[] = [];
  for (let i = 1; i < sortedEpisodes.length; i++) {
    const prev = sortedEpisodes[i - 1];
    const curr = sortedEpisodes[i];
    if (!prev || !curr) continue;
    const interval = daysBetweenLocalDates(prev.startDate, curr.startDate);
    if (interval < MIN_ELIGIBLE_INTERVAL) {
      flaggedGaps.push({
        fromStartDate: prev.startDate,
        toStartDate: curr.startDate,
        intervalDays: interval,
        reason: "very_short",
      });
    } else if (interval > MAX_ELIGIBLE_INTERVAL) {
      flaggedGaps.push({
        fromStartDate: prev.startDate,
        toStartDate: curr.startDate,
        intervalDays: interval,
        reason: "possible_gap",
      });
    } else {
      allIntervals.push(interval);
    }
  }

  const eligibleIntervals = allIntervals.slice(-MAX_RECENT_INTERVALS);

  // Compute estimated period duration from up to 6 completed episodes.
  const completedDurations = sortedEpisodes
    .filter((ep): ep is PeriodEpisodeInput & { endDate: string } => ep.endDate !== null)
    .map((ep) => daysBetweenLocalDates(ep.startDate, ep.endDate) + 1)
    .filter((d) => d >= 1 && d <= 21)
    .slice(-MAX_RECENT_DURATIONS);

  const estimatedPeriodDuration =
    completedDurations.length > 0
      ? roundMean(completedDurations)
      : (input.usualPeriodDuration ?? null);
  const durationIsProvisional = completedDurations.length === 0 && estimatedPeriodDuration !== null;

  // If predictions are paused by user, preserve cycle day & history without forecasts.
  if (predictionMode === "paused") {
    return {
      modelVersion: PREDICTION_MODEL_VERSION,
      availabilityStatus: "paused",
      dataSufficiency:
        eligibleIntervals.length >= 3
          ? "sufficient"
          : eligibleIntervals.length === 2
            ? "two_intervals"
            : eligibleIntervals.length === 1
              ? "one_interval"
              : "none",
      cycleDay,
      isOngoingPeriod: ongoingEpisode !== null,
      ongoingEpisodeId: ongoingEpisode?.id ?? null,
      latestConfirmedStartDate: latestEpisode.startDate,
      latestStartDate: null,
      completedIntervalCount: allIntervals.length,
      eligibleIntervals,
      flaggedGaps,
      estimatedCycleLength: null,
      estimatedPeriodDuration,
      durationIsProvisional,
      uncertaintyMarginDays: null,
      expectedStartDate: null,
      earliestStartDate: null,
      daysUntilExpectedStart: null,
      estimatedPhase: ongoingEpisode ? "menstrual" : "unknown",
      phaseIsEstimate: !ongoingEpisode,
      optionalOvulationDate: null,
      fertileWindowStart: null,
      fertileWindowEnd: null,
      explanation: "Predictions are currently paused. Your recorded history remains intact.",
    };
  }

  // Apply PRD §4.1 uncertainty rules.
  let dataSufficiency: DataSufficiency = "none";
  let estimatedCycleLength: number | null = null;
  let uncertaintyMarginDays: number | null = null;
  let explanation = "";

  if (eligibleIntervals.length >= 3) {
    dataSufficiency = "sufficient";
    estimatedCycleLength = roundMean(eligibleIntervals);
    const roundedSd = Math.round(sampleStandardDeviation(eligibleIntervals));
    uncertaintyMarginDays = Math.max(2, roundedSd);
    explanation = `Based on the mean of your ${eligibleIntervals.length} most recent eligible cycle intervals (${eligibleIntervals.join(", ")} days). Range reflects heuristic variability (±${uncertaintyMarginDays} days), not a calibrated probability.`;
  } else if (eligibleIntervals.length === 2) {
    dataSufficiency = "two_intervals";
    estimatedCycleLength = roundMean(eligibleIntervals);
    const roundedSd = Math.round(sampleStandardDeviation(eligibleIntervals));
    uncertaintyMarginDays = Math.max(5, roundedSd);
    explanation = `Early estimate from 2 completed intervals (${eligibleIntervals.join(", ")} days) with a wider ±${uncertaintyMarginDays}-day heuristic window.`;
  } else if (eligibleIntervals.length === 1) {
    dataSufficiency = "one_interval";
    estimatedCycleLength = eligibleIntervals[0] ?? null;
    uncertaintyMarginDays = 5;
    explanation = `Early estimate from 1 completed interval (${estimatedCycleLength} days) with a ±5-day heuristic window.`;
  } else if (input.usualCycleLength && input.usualCycleLength >= 15 && input.usualCycleLength <= 90) {
    dataSufficiency = "provisional_user_baseline";
    estimatedCycleLength = input.usualCycleLength;
    uncertaintyMarginDays = 5;
    explanation = `Provisional estimate using your stated usual cycle length (${input.usualCycleLength} days) with a ±5-day heuristic window. Confirmed history will refine this.`;
  } else {
    explanation =
      "More confirmed period starts (or an optional usual cycle length in preferences) are needed before showing an estimate.";
  }

  if (flaggedGaps.length > 0 && estimatedCycleLength !== null && uncertaintyMarginDays !== null) {
    // Widen uncertainty slightly when unusual intervals exist; never silently delete outliers.
    uncertaintyMarginDays = Math.max(uncertaintyMarginDays, 5);
    explanation += ` ${flaggedGaps.length} unusual interval${flaggedGaps.length > 1 ? "s were" : " was"} flagged for review and not silently discarded.`;
  }

  if (estimatedCycleLength === null || uncertaintyMarginDays === null) {
    return {
      modelVersion: PREDICTION_MODEL_VERSION,
      availabilityStatus: ongoingEpisode ? "ongoing" : "insufficient_data",
      dataSufficiency,
      cycleDay,
      isOngoingPeriod: ongoingEpisode !== null,
      ongoingEpisodeId: ongoingEpisode?.id ?? null,
      latestConfirmedStartDate: latestEpisode.startDate,
      latestStartDate: null,
      completedIntervalCount: allIntervals.length,
      eligibleIntervals,
      flaggedGaps,
      estimatedCycleLength: null,
      estimatedPeriodDuration,
      durationIsProvisional,
      uncertaintyMarginDays: null,
      expectedStartDate: null,
      earliestStartDate: null,
      daysUntilExpectedStart: null,
      estimatedPhase: ongoingEpisode ? "menstrual" : "unknown",
      phaseIsEstimate: !ongoingEpisode,
      optionalOvulationDate: null,
      fertileWindowStart: null,
      fertileWindowEnd: null,
      explanation,
    };
  }

  const expectedStartDate = addLocalDays(latestEpisode.startDate, estimatedCycleLength);
  const earliestStartDate = addLocalDays(expectedStartDate, -uncertaintyMarginDays);
  const latestEstimateDate = addLocalDays(expectedStartDate, uncertaintyMarginDays);
  const daysUntilExpectedStart = daysBetweenLocalDates(input.today, expectedStartDate);

  let availabilityStatus: PredictionAvailabilityStatus;
  if (ongoingEpisode) {
    availabilityStatus = "ongoing";
  } else if (daysBetweenLocalDates(latestEstimateDate, input.today) > 0) {
    availabilityStatus = "overdue";
  } else if (
    daysBetweenLocalDates(earliestStartDate, input.today) >= 0 &&
    daysBetweenLocalDates(input.today, latestEstimateDate) >= 0
  ) {
    availabilityStatus = "due_window";
  } else {
    availabilityStatus = "upcoming";
  }

  // Optional personal-only ovulation estimate (PRD §4.2).
  // Require ≥3 eligible intervals, no flagged gaps, not marked irregular, opted in.
  const ovulationEligible =
    showFertilityEstimates &&
    eligibleIntervals.length >= 3 &&
    flaggedGaps.length === 0 &&
    input.regularity !== "irregular" &&
    sampleStandardDeviation(eligibleIntervals) <= 7;

  const approximateOvulationDate =
    eligibleIntervals.length >= 3 && flaggedGaps.length === 0 && input.regularity !== "irregular"
      ? addLocalDays(expectedStartDate, -14)
      : null;

  const optionalOvulationDate = ovulationEligible ? approximateOvulationDate : null;
  const fertileWindowStart = optionalOvulationDate ? addLocalDays(optionalOvulationDate, -5) : null;
  const fertileWindowEnd = optionalOvulationDate ? addLocalDays(optionalOvulationDate, 1) : null;

  // Simplified educational 4-phase classification for Personal UI.
  let estimatedPhase: CyclePhase = "unknown";
  let phaseIsEstimate = true;

  const inConfirmedPeriod = sortedEpisodes.some((ep) => {
    const startDiff = daysBetweenLocalDates(ep.startDate, input.today);
    if (startDiff < 0) return false;
    if (ep.endDate === null) return true;
    return daysBetweenLocalDates(input.today, ep.endDate) >= 0;
  });

  if (inConfirmedPeriod) {
    estimatedPhase = "menstrual";
    phaseIsEstimate = false;
  } else if (availabilityStatus === "overdue") {
    estimatedPhase = "unknown";
    phaseIsEstimate = true;
  } else if (approximateOvulationDate) {
    const distFromOv = daysBetweenLocalDates(approximateOvulationDate, input.today);
    if (distFromOv === 0 && ovulationEligible) {
      estimatedPhase = "ovulation_estimate";
    } else if (distFromOv < 0) {
      estimatedPhase = "follicular";
    } else {
      estimatedPhase = "luteal";
    }
  } else {
    // Without reliable ovulation anchor, keep phase honestly marked unknown when uncertain.
    const approxDuration = estimatedPeriodDuration ?? 5;
    if (cycleDay <= approxDuration) {
      estimatedPhase = "menstrual";
    } else {
      estimatedPhase = "follicular";
    }
  }

  return {
    modelVersion: PREDICTION_MODEL_VERSION,
    availabilityStatus,
    dataSufficiency,
    cycleDay,
    isOngoingPeriod: ongoingEpisode !== null,
    ongoingEpisodeId: ongoingEpisode?.id ?? null,
    latestConfirmedStartDate: latestEpisode.startDate,
    completedIntervalCount: allIntervals.length,
    eligibleIntervals,
    flaggedGaps,
    estimatedCycleLength,
    estimatedPeriodDuration,
    durationIsProvisional,
    uncertaintyMarginDays,
    expectedStartDate,
    earliestStartDate,
    latestStartDate: latestEstimateDate,
    daysUntilExpectedStart,
    estimatedPhase,
    phaseIsEstimate,
    optionalOvulationDate,
    fertileWindowStart,
    fertileWindowEnd,
    explanation,
  };
}

/**
 * Classifies a single calendar date (YYYY-MM-DD) for Personal Calendar rendering.
 * MVP shows ONLY the next estimated cycle; dates after latestStartDate remain unestimated.
 */
export type CalendarDayCategory =
  | "recorded_menstruation"
  | "estimated_menstruation"
  | "estimated_ovulation"
  | "fertile_window"
  | "estimated_follicular"
  | "estimated_luteal"
  | "none";

export function classifyCalendarDay(
  date: string,
  episodes: readonly PeriodEpisodeInput[],
  prediction: PredictionResult,
  showFertilityEstimates: boolean,
): CalendarDayCategory {
  // 1. Confirmed recorded menstruation always wins.
  for (const ep of episodes) {
    if (daysBetweenLocalDates(ep.startDate, date) >= 0) {
      if (ep.endDate === null) {
        return "recorded_menstruation";
      }
      if (daysBetweenLocalDates(date, ep.endDate) >= 0) {
        return "recorded_menstruation";
      }
    }
  }

  if (
    !prediction.latestConfirmedStartDate ||
    !prediction.expectedStartDate ||
    !prediction.earliestStartDate ||
    !prediction.latestStartDate
  ) {
    return "none";
  }

  // Only show estimates for the current/next estimated cycle window (PRD FR-04).
  const estimatedDuration = prediction.estimatedPeriodDuration ?? 5;
  const estPeriodEnd = addLocalDays(prediction.expectedStartDate, Math.max(0, estimatedDuration - 1));
  const cycleHorizonEnd =
    daysBetweenLocalDates(estPeriodEnd, prediction.latestStartDate) >= 0
      ? estPeriodEnd
      : prediction.latestStartDate;

  // Outside the current cycle or beyond the next estimated period -> no estimate.
  if (
    daysBetweenLocalDates(prediction.latestConfirmedStartDate, date) < 0 ||
    daysBetweenLocalDates(date, cycleHorizonEnd) < 0
  ) {
    return "none";
  }

  // Estimated next menstruation window.
  if (
    daysBetweenLocalDates(prediction.earliestStartDate, date) >= 0 &&
    daysBetweenLocalDates(date, cycleHorizonEnd) >= 0
  ) {
    return "estimated_menstruation";
  }

  // Optional personal-only ovulation & fertile window (never shown in Partner Mode).
  if (showFertilityEstimates && prediction.optionalOvulationDate) {
    if (date === prediction.optionalOvulationDate) {
      return "estimated_ovulation";
    }
    if (
      prediction.fertileWindowStart &&
      prediction.fertileWindowEnd &&
      daysBetweenLocalDates(prediction.fertileWindowStart, date) >= 0 &&
      daysBetweenLocalDates(date, prediction.fertileWindowEnd) >= 0
    ) {
      return "fertile_window";
    }
  }

  // Estimated follicular vs luteal split when an approximate anchor exists.
  if (prediction.eligibleIntervals.length >= 3 && prediction.flaggedGaps.length === 0) {
    const approxOvulation = addLocalDays(prediction.expectedStartDate, -14);
    if (daysBetweenLocalDates(date, approxOvulation) > 0) {
      return "estimated_follicular";
    }
    return "estimated_luteal";
  }

  return "none";
}
