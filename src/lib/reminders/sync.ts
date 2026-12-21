/**
 * Server-side sync helper for discreet in-app reminders.
 * Runs idempotently on notification fetch without exposing private owner data.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { computePrediction } from "@/lib/cycle-engine";
import { todayInTimezone } from "@/lib/cycle-engine/local-date";
import {
  computeDueInAppReminders,
  currentHHMMInTimezone,
  type ReminderType,
} from "./evaluate";

export async function syncDueInAppRemindersForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const [{ data: profile }, { data: prefRows }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
    supabase
      .from("reminder_preferences")
      .select("type, enabled, lead_days, time_of_day, quiet_start, quiet_end, discreet_mode")
      .eq("user_id", userId)
      .eq("enabled", true),
  ]);

  if (!prefRows || prefRows.length === 0) return;

  const timezone = profile?.timezone ?? "UTC";
  const now = new Date();
  const localDate = todayInTimezone(timezone, now);
  const currentHHMM = currentHHMMInTimezone(timezone, now);

  const hasPeriodPref = prefRows.some((p) => p.type === "period_estimate");
  const hasCheckinPref = prefRows.some((p) => p.type === "daily_checkin");
  const hasPartnerPref = prefRows.some((p) => p.type === "partner_checkin");

  const [predRes, logRes, partnerConnRes] = await Promise.all([
    hasPeriodPref
      ? supabase
          .from("predictions")
          .select("expected_start_date, availability_status")
          .eq("user_id", userId)
          .order("generated_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    hasCheckinPref
      ? supabase
          .from("daily_logs")
          .select("id")
          .eq("user_id", userId)
          .eq("log_date", localDate)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    hasPartnerPref
      ? supabase
          .from("couple_connections")
          .select("id, owner_id")
          .eq("partner_id", userId)
          .eq("status", "active")
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  let activePartnerConnection: Parameters<typeof computeDueInAppReminders>[0]["activePartnerConnection"] =
    null;

  if (partnerConnRes.data) {
    const conn = partnerConnRes.data;
    const admin = createSupabaseServerAdminClient();
    const nowIso = now.toISOString();

    const [{ data: scopeRow }, { data: careRow }] = await Promise.all([
      admin
        .from("sharing_permissions")
        .select("enabled")
        .eq("connection_id", conn.id)
        .eq("scope", "upcoming_period")
        .maybeSingle(),
      admin
        .from("care_requests")
        .select("selections")
        .eq("connection_id", conn.id)
        .is("withdrawn_at", null)
        .gt("expires_at", nowIso)
        .maybeSingle(),
    ]);

    const requestsPersonalSpace = Boolean(
      careRow?.selections?.includes("personal_space"),
    );
    const upcomingEnabled = Boolean(scopeRow?.enabled);

    let ownerExpectedStartDate: string | null = null;
    let ownerPredictionsPaused = false;

    if (upcomingEnabled && !requestsPersonalSpace) {
      const [{ data: ownerProfile }, { data: ownerPrefs }, { data: ownerPeriods }] =
        await Promise.all([
          admin.from("profiles").select("timezone").eq("id", conn.owner_id).maybeSingle(),
          admin
            .from("cycle_preferences")
            .select("usual_cycle_length, usual_period_duration, regularity, prediction_mode")
            .eq("user_id", conn.owner_id)
            .maybeSingle(),
          admin
            .from("period_records")
            .select("id, start_date, end_date")
            .eq("user_id", conn.owner_id)
            .order("start_date", { ascending: true }),
        ]);

      ownerPredictionsPaused = ownerPrefs?.prediction_mode === "paused";
      if (!ownerPredictionsPaused) {
        const ownerToday = todayInTimezone(ownerProfile?.timezone ?? "UTC", now);
        const pred = computePrediction({
          episodes: (ownerPeriods ?? []).map((p) => ({
            id: p.id,
            startDate: p.start_date,
            endDate: p.end_date,
          })),
          today: ownerToday,
          usualCycleLength: ownerPrefs?.usual_cycle_length ?? null,
          usualPeriodDuration: ownerPrefs?.usual_period_duration ?? null,
          regularity: ownerPrefs?.regularity ?? null,
          predictionMode: "active",
          showFertilityEstimates: false,
        });
        ownerExpectedStartDate = pred.expectedStartDate;
      }
    }

    activePartnerConnection = {
      connectionId: conn.id,
      upcomingPeriodScopeEnabled: upcomingEnabled,
      ownerExpectedStartDate,
      ownerPredictionsPaused,
      requestsPersonalSpace,
    };
  }

  const due = computeDueInAppReminders({
    userId,
    localDate,
    currentHHMM,
    preferences: prefRows.map((p) => ({
      type: p.type as ReminderType,
      enabled: p.enabled,
      leadDays: p.lead_days,
      timeOfDay: p.time_of_day,
      quietStart: p.quiet_start,
      quietEnd: p.quiet_end,
      discreetMode: p.discreet_mode,
    })),
    personalExpectedStartDate: predRes.data?.expected_start_date ?? null,
    predictionsPaused: predRes.data?.availability_status === "paused",
    hasLoggedToday: Boolean(logRes.data),
    activePartnerConnection,
  });

  if (due.length === 0) return;

  await supabase.from("notifications").upsert(
    due.map((item) => ({
      recipient_id: userId,
      type: item.type,
      scheduled_at: now.toISOString(),
      status: "delivered" as const,
      connection_id: item.connectionId,
      deduplication_key: item.deduplicationKey,
    })),
    { onConflict: "deduplication_key", ignoreDuplicates: true },
  );
}
