/**
 * Server-side owner-scoped period & prediction recalculation service.
 * Always runs with the authenticated user's SSR Supabase client so RLS applies.
 * Never overwrites historical period_records; stores only derived forecasts.
 */

import {
  computePrediction,
  type PredictionResult,
} from "@/lib/cycle-engine";
import { todayInTimezone } from "@/lib/cycle-engine/local-date";
import type { Database } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";

type Client = SupabaseClient<Database>;

export interface PersonalDashboardSnapshot {
  authenticated: true;
  userId: string;
  today: string;
  profile: Database["public"]["Tables"]["profiles"]["Row"] | null;
  preferences: Database["public"]["Tables"]["cycle_preferences"]["Row"] | null;
  periods: Database["public"]["Tables"]["period_records"]["Row"][];
  prediction: PredictionResult;
  sourceRevision: number;
}

export async function recomputeAndPersistPrediction(
  supabase: Client,
  userId: string,
  bumpRevision = false,
): Promise<{ prediction: PredictionResult; sourceRevision: number; today: string }> {
  const [{ data: profile }, { data: prefs }, { data: periods }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("cycle_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("period_records")
      .select("*")
      .eq("user_id", userId)
      .order("start_date", { ascending: true }),
  ]);

  let nextRevision = prefs?.source_revision ?? 1;
  if (bumpRevision) {
    nextRevision = nextRevision + 1;
    await supabase.from("cycle_preferences").upsert({
      user_id: userId,
      source_revision: nextRevision,
      usual_cycle_length: prefs?.usual_cycle_length ?? null,
      usual_period_duration: prefs?.usual_period_duration ?? null,
      regularity: prefs?.regularity ?? null,
      goal: prefs?.goal ?? null,
      prediction_mode: prefs?.prediction_mode ?? "active",
      show_fertility_estimates: prefs?.show_fertility_estimates ?? false,
      week_start: prefs?.week_start ?? 1,
    });
  }

  const today = todayInTimezone(profile?.timezone ?? "UTC");
  const prediction = computePrediction({
    episodes: (periods ?? []).map((p) => ({
      id: p.id,
      startDate: p.start_date,
      endDate: p.end_date,
    })),
    today,
    usualCycleLength: prefs?.usual_cycle_length ?? null,
    usualPeriodDuration: prefs?.usual_period_duration ?? null,
    regularity: prefs?.regularity ?? null,
    predictionMode: prefs?.prediction_mode ?? "active",
    showFertilityEstimates: prefs?.show_fertility_estimates ?? false,
  });

  // Replace stale derived forecast row(s) with the freshly computed snapshot.
  await supabase.from("predictions").delete().eq("user_id", userId);
  await supabase.from("predictions").insert({
    user_id: userId,
    expected_start_date: prediction.expectedStartDate,
    earliest_start_date: prediction.earliestStartDate,
    latest_start_date: prediction.latestStartDate,
    estimated_cycle_length: prediction.estimatedCycleLength,
    estimated_period_duration: prediction.estimatedPeriodDuration,
    cycle_day: prediction.cycleDay,
    optional_ovulation_date: prediction.optionalOvulationDate,
    fertile_window_start: prediction.fertileWindowStart,
    fertile_window_end: prediction.fertileWindowEnd,
    data_sufficiency: prediction.dataSufficiency,
    availability_status: prediction.availabilityStatus,
    explanation: prediction.explanation,
    model_version: prediction.modelVersion,
    source_revision: nextRevision,
  });

  return { prediction, sourceRevision: nextRevision, today };
}

export async function loadPersonalDashboardSnapshot(
  supabase: Client,
  userId: string,
): Promise<PersonalDashboardSnapshot> {
  const [{ data: profile }, { data: prefs }, { data: periods }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("cycle_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("period_records")
      .select("*")
      .eq("user_id", userId)
      .order("start_date", { ascending: false }),
  ]);

  const today = todayInTimezone(profile?.timezone ?? "UTC");
  const prediction = computePrediction({
    episodes: (periods ?? []).map((p) => ({
      id: p.id,
      startDate: p.start_date,
      endDate: p.end_date,
    })),
    today,
    usualCycleLength: prefs?.usual_cycle_length ?? null,
    usualPeriodDuration: prefs?.usual_period_duration ?? null,
    regularity: prefs?.regularity ?? null,
    predictionMode: prefs?.prediction_mode ?? "active",
    showFertilityEstimates: prefs?.show_fertility_estimates ?? false,
  });

  return {
    authenticated: true,
    userId,
    today,
    profile: profile ?? null,
    preferences: prefs ?? null,
    periods: periods ?? [],
    prediction,
    sourceRevision: prefs?.source_revision ?? 1,
  };
}
