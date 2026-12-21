import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { computeInsightsReport, type InsightsRange } from "@/lib/analytics";
import { todayInTimezone } from "@/lib/cycle-engine/local-date";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const rangeSchema = z.enum(["30d", "3m", "6m", "12m", "all"]).default("all");

export async function GET(request: NextRequest) {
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

  const parsedRange = rangeSchema.safeParse(
    request.nextUrl.searchParams.get("range") ?? "all",
  );
  const range: InsightsRange = parsedRange.success ? parsedRange.data : "all";

  const [{ data: profile }, { data: periods }, { data: logs }, { data: catalog }] =
    await Promise.all([
      supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
      supabase
        .from("period_records")
        .select("id, start_date, end_date")
        .eq("user_id", user.id)
        .order("start_date", { ascending: true }),
      supabase
        .from("daily_logs")
        .select("id, log_date, mood, mood_custom, pain, energy, sleep_minutes, symptom_status")
        .eq("user_id", user.id)
        .order("log_date", { ascending: true }),
      supabase.from("symptom_catalog").select("id, name"),
    ]);

  const logIds = (logs ?? []).map((l) => l.id);
  const { data: attached } = logIds.length
    ? await supabase
        .from("daily_log_symptoms")
        .select("daily_log_id, symptom_id")
        .in("daily_log_id", logIds)
    : { data: [] };

  const nameById = new Map((catalog ?? []).map((s) => [s.id, s.name]));
  const symptomsByLog = new Map<string, string[]>();
  for (const row of attached ?? []) {
    const list = symptomsByLog.get(row.daily_log_id) ?? [];
    const name = nameById.get(row.symptom_id);
    if (name) list.push(name);
    symptomsByLog.set(row.daily_log_id, list);
  }

  const today = todayInTimezone(profile?.timezone ?? "UTC");
  const report = computeInsightsReport(
    (periods ?? []).map((p) => ({
      id: p.id,
      startDate: p.start_date,
      endDate: p.end_date,
    })),
    (logs ?? []).map((l) => ({
      logDate: l.log_date,
      mood: l.mood === "custom" ? l.mood_custom || "Other" : l.mood,
      pain: l.pain,
      energy: l.energy,
      sleepMinutes: l.sleep_minutes,
      symptomStatus: l.symptom_status,
      symptomNames: symptomsByLog.get(l.id) ?? [],
    })),
    range,
    today,
  );

  return NextResponse.json({ report }, { headers: NO_STORE_HEADERS });
}
