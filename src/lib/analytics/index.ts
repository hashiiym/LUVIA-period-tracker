/**
 * Luvia V1.1 — Deterministic Cycle & Wellness Analytics (Phase 3 / PRD FR-06)
 *
 * Strict guarantees:
 * - Computed purely from confirmed owner records (never fabricated estimates).
 * - Missing days are NEVER counted as symptom-free.
 * - Phase/symptom counts are strictly descriptive, never causal or diagnostic.
 */

import { addLocalDays, daysBetweenLocalDates } from "@/lib/cycle-engine/local-date";

export type InsightsRange = "30d" | "3m" | "6m" | "12m" | "all";

export interface AnalyticsPeriodInput {
  id: string;
  startDate: string;
  endDate: string | null;
}

export interface AnalyticsDailyLogInput {
  logDate: string;
  mood: string | null;
  pain: number | null;
  energy: number | null;
  sleepMinutes: number | null;
  symptomStatus: "not_logged" | "none" | "logged";
  symptomNames: string[];
}

export interface CycleBarPoint {
  startDate: string;
  endDate: string | null;
  cycleLengthDays: number | null;
  periodDurationDays: number | null;
}

export interface FrequencyItem {
  label: string;
  count: number;
  percentageOfLoggedDays: number;
}

export interface TrendSummary {
  loggedDays: number;
  average: number | null;
  min: number | null;
  max: number | null;
}

export interface InsightsReport {
  range: InsightsRange;
  periodCount: number;
  completedCycleCount: number;
  averageCycleLength: number | null;
  shortestCycle: number | null;
  longestCycle: number | null;
  cycleVariabilityDays: number | null;
  averagePeriodDuration: number | null;
  cycleHistory: CycleBarPoint[];
  loggedDayCount: number;
  symptomLoggedDayCount: number;
  symptomFrequencies: FrequencyItem[];
  moodFrequencies: FrequencyItem[];
  painTrend: TrendSummary;
  energyTrend: TrendSummary;
  sleepHoursTrend: TrendSummary;
}

function getCutoffDate(range: InsightsRange, today: string): string | null {
  switch (range) {
    case "30d":
      return addLocalDays(today, -30);
    case "3m":
      return addLocalDays(today, -92);
    case "6m":
      return addLocalDays(today, -183);
    case "12m":
      return addLocalDays(today, -365);
    case "all":
      return null;
  }
}

function summarizeNumbers(values: readonly number[]): TrendSummary {
  if (values.length === 0) {
    return { loggedDays: 0, average: null, min: null, max: null };
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  return {
    loggedDays: values.length,
    average: Math.round((sum / values.length) * 10) / 10,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

function sampleSd(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
  return Math.round(Math.sqrt(variance) * 10) / 10;
}

export function computeInsightsReport(
  periods: readonly AnalyticsPeriodInput[],
  dailyLogs: readonly AnalyticsDailyLogInput[],
  range: InsightsRange,
  today: string,
): InsightsReport {
  const cutoff = getCutoffDate(range, today);

  const filteredPeriods = [...periods]
    .filter((p) => daysBetweenLocalDates(p.startDate, today) >= 0)
    .filter((p) => !cutoff || daysBetweenLocalDates(cutoff, p.startDate) >= 0)
    .sort((a, b) => daysBetweenLocalDates(b.startDate, a.startDate));

  // Build cycle history timeline with intervals between consecutive starts.
  const cycleLengths: number[] = [];
  const periodDurations: number[] = [];
  const cycleHistory: CycleBarPoint[] = [];

  for (let i = 0; i < filteredPeriods.length; i++) {
    const curr = filteredPeriods[i];
    if (!curr) continue;
    const next = filteredPeriods[i + 1];
    const cycleLengthDays = next
      ? daysBetweenLocalDates(curr.startDate, next.startDate)
      : null;
    const periodDurationDays = curr.endDate
      ? daysBetweenLocalDates(curr.startDate, curr.endDate) + 1
      : null;

    if (cycleLengthDays !== null && cycleLengthDays > 0) {
      cycleLengths.push(cycleLengthDays);
    }
    if (periodDurationDays !== null && periodDurationDays > 0) {
      periodDurations.push(periodDurationDays);
    }

    cycleHistory.push({
      startDate: curr.startDate,
      endDate: curr.endDate,
      cycleLengthDays,
      periodDurationDays,
    });
  }

  const filteredLogs = dailyLogs
    .filter((l) => daysBetweenLocalDates(l.logDate, today) >= 0)
    .filter((l) => !cutoff || daysBetweenLocalDates(cutoff, l.logDate) >= 0);

  // ONLY days explicitly marked 'none' or 'logged' count in the symptom denominator.
  // Missing or 'not_logged' days are NEVER treated as symptom-free.
  const symptomAssessedLogs = filteredLogs.filter(
    (l) => l.symptomStatus === "none" || l.symptomStatus === "logged",
  );
  const symptomCounts = new Map<string, number>();
  for (const log of symptomAssessedLogs) {
    for (const name of new Set(log.symptomNames)) {
      symptomCounts.set(name, (symptomCounts.get(name) ?? 0) + 1);
    }
  }
  const symptomFrequencies: FrequencyItem[] = [...symptomCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => ({
      label,
      count,
      percentageOfLoggedDays:
        symptomAssessedLogs.length > 0
          ? Math.round((count / symptomAssessedLogs.length) * 100)
          : 0,
    }));

  const moodLogs = filteredLogs.filter((l) => Boolean(l.mood));
  const moodCounts = new Map<string, number>();
  for (const log of moodLogs) {
    if (!log.mood) continue;
    moodCounts.set(log.mood, (moodCounts.get(log.mood) ?? 0) + 1);
  }
  const moodFrequencies: FrequencyItem[] = [...moodCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => ({
      label,
      count,
      percentageOfLoggedDays:
        moodLogs.length > 0 ? Math.round((count / moodLogs.length) * 100) : 0,
    }));

  const painValues = filteredLogs
    .map((l) => l.pain)
    .filter((v): v is number => v !== null && v !== undefined);
  const energyValues = filteredLogs
    .map((l) => l.energy)
    .filter((v): v is number => v !== null && v !== undefined);
  const sleepHours = filteredLogs
    .map((l) => l.sleepMinutes)
    .filter((v): v is number => v !== null && v !== undefined)
    .map((mins) => Math.round((mins / 60) * 10) / 10);

  return {
    range,
    periodCount: filteredPeriods.length,
    completedCycleCount: cycleLengths.length,
    averageCycleLength:
      cycleLengths.length > 0
        ? Math.round((cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length) * 10) / 10
        : null,
    shortestCycle: cycleLengths.length > 0 ? Math.min(...cycleLengths) : null,
    longestCycle: cycleLengths.length > 0 ? Math.max(...cycleLengths) : null,
    cycleVariabilityDays: sampleSd(cycleLengths),
    averagePeriodDuration:
      periodDurations.length > 0
        ? Math.round((periodDurations.reduce((a, b) => a + b, 0) / periodDurations.length) * 10) / 10
        : null,
    cycleHistory: cycleHistory.reverse(),
    loggedDayCount: filteredLogs.length,
    symptomLoggedDayCount: symptomAssessedLogs.length,
    symptomFrequencies,
    moodFrequencies,
    painTrend: summarizeNumbers(painValues),
    energyTrend: summarizeNumbers(energyValues),
    sleepHoursTrend: summarizeNumbers(sleepHours),
  };
}
