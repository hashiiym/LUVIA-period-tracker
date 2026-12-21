import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError, localDateSchema } from "@/lib/validation/schemas";
import { daysBetweenLocalDates, todayInTimezone } from "@/lib/cycle-engine/local-date";

const upsertDailyLogSchema = z.object({
  logDate: localDateSchema,
  mood: z
    .enum([
      "happy",
      "calm",
      "energetic",
      "emotional",
      "anxious",
      "irritable",
      "sad",
      "low",
      "custom",
    ])
    .nullable()
    .optional(),
  moodCustom: z.string().trim().max(40).nullable().optional(),
  flow: z.enum(["light", "medium", "heavy", "very_heavy"]).nullable().optional(),
  spotting: z.boolean().optional(),
  pain: z.number().int().min(0).max(10).nullable().optional(),
  energy: z.number().int().min(1).max(5).nullable().optional(),
  sleepMinutes: z.number().int().min(0).max(1440).nullable().optional(),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  waterMl: z.number().int().min(0).max(10000).nullable().optional(),
  activityMinutes: z.number().int().min(0).max(1440).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  symptomStatus: z.enum(["not_logged", "none", "logged"]).optional(),
  symptomIds: z.array(z.string().uuid()).max(20).optional(),
});

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  const dateParam = request.nextUrl.searchParams.get("date");
  if (dateParam && !localDateSchema.safeParse(dateParam).success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid date parameter."), 400);
  }

  let query = supabase
    .from("daily_logs")
    .select("*")
    .eq("user_id", user.id)
    .order("log_date", { ascending: false })
    .limit(dateParam ? 1 : 30);

  if (dateParam) {
    query = query.eq("log_date", dateParam);
  }

  const { data: logs, error } = await query;
  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to load daily logs."), 500);
  }

  const logIds = (logs ?? []).map((l) => l.id);
  const { data: attached } = logIds.length
    ? await supabase
        .from("daily_log_symptoms")
        .select("daily_log_id, symptom_id, severity")
        .in("daily_log_id", logIds)
    : { data: [] };

  const symptomMap = new Map<string, string[]>();
  for (const row of attached ?? []) {
    const list = symptomMap.get(row.daily_log_id) ?? [];
    list.push(row.symptom_id);
    symptomMap.set(row.daily_log_id, list);
  }

  return jsonNoStore({
    logs: (logs ?? []).map((l) => ({
      ...l,
      symptom_ids: symptomMap.get(l.id) ?? [],
    })),
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid JSON payload."), 400);
  }

  const parsed = upsertDailyLogSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Check your daily log entries and try again.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const today = todayInTimezone(profile?.timezone ?? "UTC");
  if (daysBetweenLocalDates(parsed.data.logDate, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Cannot log confirmed entries for a future date."),
      400,
    );
  }

  const symptomIds = parsed.data.symptomIds ?? [];
  const derivedSymptomStatus =
    parsed.data.symptomStatus ?? (symptomIds.length > 0 ? "logged" : "not_logged");

  const { data: saved, error } = await supabase
    .from("daily_logs")
    .upsert(
      {
        user_id: user.id,
        log_date: parsed.data.logDate,
        mood: parsed.data.mood ?? null,
        mood_custom: parsed.data.moodCustom ?? null,
        flow: parsed.data.flow ?? null,
        spotting: parsed.data.spotting ?? false,
        pain: parsed.data.pain ?? null,
        energy: parsed.data.energy ?? null,
        sleep_minutes: parsed.data.sleepMinutes ?? null,
        sleep_quality: parsed.data.sleepQuality ?? null,
        water_ml: parsed.data.waterMl ?? null,
        activity_minutes: parsed.data.activityMinutes ?? null,
        notes: parsed.data.notes ?? null,
        symptom_status: derivedSymptomStatus,
      },
      { onConflict: "user_id,log_date" },
    )
    .select("*")
    .single();

  if (error || !saved) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to save daily log."), 500);
  }

  // Sync child symptoms cleanly
  if (parsed.data.symptomIds !== undefined) {
    await supabase.from("daily_log_symptoms").delete().eq("daily_log_id", saved.id);
    if (symptomIds.length > 0) {
      await supabase.from("daily_log_symptoms").insert(
        symptomIds.map((symptom_id) => ({
          daily_log_id: saved.id,
          symptom_id,
        })),
      );
    }
  }

  // PRD §8.2: On health-log edit, withdraw prior shared daily snapshots for that date
  // so partner never displays stale mood/symptoms without explicit re-share.
  await supabase
    .from("shared_daily_entries")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .eq("local_date", parsed.data.logDate)
    .is("withdrawn_at", null);

  return jsonNoStore({
    log: {
      ...saved,
      symptom_ids: symptomIds,
    },
  });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const dateParam = request.nextUrl.searchParams.get("date");
  if (!dateParam || !localDateSchema.safeParse(dateParam).success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Valid date query param required."), 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  await supabase
    .from("daily_logs")
    .delete()
    .eq("user_id", user.id)
    .eq("log_date", dateParam);

  await supabase
    .from("shared_daily_entries")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .eq("local_date", dateParam)
    .is("withdrawn_at", null);

  return jsonNoStore({ ok: true });
}
