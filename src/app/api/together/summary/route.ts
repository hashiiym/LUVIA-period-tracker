import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { computePrediction } from "@/lib/cycle-engine";
import { todayInTimezone } from "@/lib/cycle-engine/local-date";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { projectPartnerSummary } from "@/features/sharing/permissions";
import {
  SHARING_SCOPES,
  type CareRequestOption,
  type PartnerSummaryDTO,
  type SharingPermissionMap,
} from "@/types/domain";
import { createDefaultSharingPermissions } from "@/features/sharing/permissions";

/**
 * Protected, allowlisted Partner Summary projection (PRD FR-10, FR-11, FR-15).
 * ALWAYS returns Cache-Control: private, no-store.
 * Raw personal tables are NEVER returned directly to partners.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."),
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      createSafeApiError("UNAUTHORIZED", "Authentication required."),
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  // Freshly verify active or paused connection where caller is the partner.
  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status, updated_at")
    .eq("partner_id", user.id)
    .in("status", ["active", "paused"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!conn) {
    return NextResponse.json(
      { summary: null, status: "not_connected" },
      { headers: NO_STORE_HEADERS },
    );
  }

  const admin = createSupabaseServerAdminClient();
  const [{ data: ownerProfile }, { data: permRows }] = await Promise.all([
    admin.from("profiles").select("nickname, timezone").eq("id", conn.owner_id).maybeSingle(),
    admin
      .from("sharing_permissions")
      .select("scope, enabled")
      .eq("connection_id", conn.id),
  ]);

  const permissions: SharingPermissionMap = createDefaultSharingPermissions();
  for (const row of permRows ?? []) {
    if ((SHARING_SCOPES as readonly string[]).includes(row.scope)) {
      permissions[row.scope] = Boolean(row.enabled);
    }
  }

  const nowIso = new Date().toISOString();

  // If connection is paused, return minimal paused envelope with ZERO health data.
  if (conn.status === "paused") {
    const pausedSummary: PartnerSummaryDTO = projectPartnerSummary(
      {
        connectionId: conn.id,
        connectedNickname: ownerProfile?.nickname || "Your partner",
        status: "paused",
        generatedAt: nowIso,
        sharedWithPermission: true,
        currentPhase: null,
        cycleDay: null,
        upcomingPeriod: null,
        currentPeriod: null,
        calendarSummary: null,
        moodToday: null,
        selectedSymptoms: null,
        careRequest: null,
        periodHistory: null,
      },
      createDefaultSharingPermissions(),
    );
    return NextResponse.json(
      { summary: pausedSummary, status: "paused", permissions: createDefaultSharingPermissions() },
      { headers: NO_STORE_HEADERS },
    );
  }

  const ownerTimezone = ownerProfile?.timezone ?? "UTC";
  const ownerToday = todayInTimezone(ownerTimezone);

  const needCycleProjection =
    permissions.current_phase ||
    permissions.cycle_day ||
    permissions.upcoming_period ||
    permissions.current_period ||
    permissions.calendar_summary ||
    permissions.period_history;

  let cycleSnapshot: ReturnType<typeof computePrediction> | null = null;
  let ownerPeriods: Array<{ start_date: string; end_date: string | null; updated_at: string }> = [];

  // Fetch all needed owner projections, daily shares, and care request in ONE parallel batch.
  const [prefsRes, periodsRes, dailySharesRes, careRes] = await Promise.all([
    needCycleProjection
      ? admin
          .from("cycle_preferences")
          .select("usual_cycle_length, usual_period_duration, regularity, prediction_mode")
          .eq("user_id", conn.owner_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    needCycleProjection
      ? admin
          .from("period_records")
          .select("start_date, end_date, updated_at")
          .eq("user_id", conn.owner_id)
          .order("start_date", { ascending: true })
      : Promise.resolve({ data: null }),
    permissions.mood_today || permissions.selected_symptoms
      ? admin
          .from("shared_daily_entries")
          .select("category, local_date, payload, expires_at")
          .eq("connection_id", conn.id)
          .is("withdrawn_at", null)
          .gt("expires_at", nowIso)
      : Promise.resolve({ data: null }),
    permissions.care_preference
      ? admin
          .from("care_requests")
          .select("selections, shared_text, expires_at, shared_at")
          .eq("connection_id", conn.id)
          .is("withdrawn_at", null)
          .gt("expires_at", nowIso)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (needCycleProjection) {
    const prefs = prefsRes.data;
    ownerPeriods = periodsRes.data ?? [];
    cycleSnapshot = computePrediction({
      episodes: ownerPeriods.map((p, idx) => ({
        id: String(idx),
        startDate: p.start_date,
        endDate: p.end_date,
      })),
      today: ownerToday,
      usualCycleLength: prefs?.usual_cycle_length ?? null,
      usualPeriodDuration: prefs?.usual_period_duration ?? null,
      regularity: prefs?.regularity ?? null,
      predictionMode: prefs?.prediction_mode ?? "active",
      // Fertility/ovulation estimates are PERMANENTLY false for partner projections.
      showFertilityEstimates: false,
    });
  }

  const lastPeriodUpdate =
    ownerPeriods.at(-1)?.updated_at ?? conn.updated_at ?? nowIso;

  const dailyShares = dailySharesRes.data;
  const careRow = careRes.data;

  const moodRow = (dailyShares ?? []).find((s) => s.category === "mood");
  const symptomRow = (dailyShares ?? []).find((s) => s.category === "symptoms");

  const safePhase =
    cycleSnapshot && cycleSnapshot.estimatedPhase !== "unknown"
      ? cycleSnapshot.estimatedPhase === "ovulation_estimate"
        ? "follicular"
        : cycleSnapshot.estimatedPhase
      : null;

  const rawDto: PartnerSummaryDTO = {
    connectionId: conn.id,
    connectedNickname: ownerProfile?.nickname || "Your partner",
    status: "active",
    generatedAt: nowIso,
    sharedWithPermission: true,
    currentPhase:
      safePhase && cycleSnapshot
        ? {
            shared: true,
            phase: safePhase,
            isEstimate: cycleSnapshot.phaseIsEstimate,
            updatedAt: lastPeriodUpdate,
          }
        : null,
    cycleDay:
      cycleSnapshot && cycleSnapshot.cycleDay !== null
        ? {
            shared: true,
            day: cycleSnapshot.cycleDay,
            updatedAt: lastPeriodUpdate,
          }
        : null,
    upcomingPeriod:
      cycleSnapshot &&
      cycleSnapshot.earliestStartDate &&
      cycleSnapshot.latestStartDate &&
      cycleSnapshot.expectedStartDate
        ? {
            shared: true,
            earliestDate: cycleSnapshot.earliestStartDate,
            latestDate: cycleSnapshot.latestStartDate,
            expectedDate: cycleSnapshot.expectedStartDate,
            approximateDaysUntil: cycleSnapshot.daysUntilExpectedStart,
            isEstimate: true,
            updatedAt: lastPeriodUpdate,
          }
        : null,
    currentPeriod: cycleSnapshot
      ? {
          shared: true,
          ongoing: cycleSnapshot.isOngoingPeriod,
          updatedAt: lastPeriodUpdate,
        }
      : null,
    calendarSummary: cycleSnapshot
      ? {
          shared: true,
          recentRanges: ownerPeriods
            .slice(-6)
            .map((p) => ({ startDate: p.start_date, endDate: p.end_date })),
          estimatedWindow:
            cycleSnapshot.earliestStartDate && cycleSnapshot.latestStartDate
              ? {
                  earliestDate: cycleSnapshot.earliestStartDate,
                  latestDate: cycleSnapshot.latestStartDate,
                }
              : null,
          updatedAt: lastPeriodUpdate,
        }
      : null,
    moodToday:
      moodRow && typeof moodRow.payload === "object" && moodRow.payload !== null
        ? {
            shared: true,
            mood: String((moodRow.payload as { mood?: unknown }).mood ?? ""),
            localDate: moodRow.local_date,
            expiresAt: moodRow.expires_at,
          }
        : null,
    selectedSymptoms:
      symptomRow && typeof symptomRow.payload === "object" && symptomRow.payload !== null
        ? {
            shared: true,
            symptoms: Array.isArray(
              (symptomRow.payload as { symptoms?: unknown }).symptoms,
            )
              ? ((symptomRow.payload as { symptoms: unknown[] }).symptoms).map(String)
              : [],
            localDate: symptomRow.local_date,
            expiresAt: symptomRow.expires_at,
          }
        : null,
    careRequest: careRow
      ? {
          shared: true,
          selections: careRow.selections as CareRequestOption[],
          sharedText: careRow.shared_text ?? undefined,
          expiresAt: careRow.expires_at,
          updatedAt: careRow.shared_at,
        }
      : null,
    periodHistory: cycleSnapshot
      ? {
          shared: true,
          completedCycles: cycleSnapshot.completedIntervalCount,
          averageCycleLength: cycleSnapshot.estimatedCycleLength,
          averagePeriodDuration: cycleSnapshot.estimatedPeriodDuration,
          dates: ownerPeriods
            .slice(-12)
            .reverse()
            .map((p) => ({ startDate: p.start_date, endDate: p.end_date })),
        }
      : null,
  };

  // Final defensive allowlist projection guarantee.
  const projected = projectPartnerSummary(rawDto, permissions);

  return NextResponse.json(
    { summary: projected, status: "active", permissions },
    { headers: NO_STORE_HEADERS },
  );
}
