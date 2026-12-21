import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { buildCsv } from "@/lib/privacy/csv";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

/**
 * Owner-only personal data export (JSON or CSV).
 * NEVER exports another person's private health records.
 */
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

  const format = request.nextUrl.searchParams.get("format") === "csv" ? "csv" : "json";

  const [
    { data: profile },
    { data: preferences },
    { data: periods },
    { data: logs },
    { data: predictions },
    { data: consents },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("nickname, timezone, locale, adult_eligible, onboarding_completed, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("cycle_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("period_records")
      .select("id, start_date, end_date, private_notes, created_at, updated_at")
      .eq("user_id", user.id)
      .order("start_date", { ascending: true }),
    supabase
      .from("daily_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("log_date", { ascending: true }),
    supabase
      .from("predictions")
      .select(
        "expected_start_date, earliest_start_date, latest_start_date, estimated_cycle_length, estimated_period_duration, data_sufficiency, model_version, generated_at",
      )
      .eq("user_id", user.id),
    supabase
      .from("privacy_consents")
      .select("consent_type, policy_version, granted_at, withdrawn_at")
      .eq("user_id", user.id),
  ]);

  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const headers = [
      "record_type",
      "date",
      "end_date",
      "mood",
      "flow",
      "spotting",
      "pain",
      "energy",
      "sleep_minutes",
      "water_ml",
      "activity_minutes",
      "symptom_status",
      "notes",
    ];
    const rows: unknown[][] = [];
    for (const p of periods ?? []) {
      rows.push([
        "period",
        p.start_date,
        p.end_date ?? "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        p.private_notes ?? "",
      ]);
    }
    for (const l of logs ?? []) {
      rows.push([
        "daily_log",
        l.log_date,
        "",
        l.mood === "custom" ? (l.mood_custom ?? "custom") : (l.mood ?? ""),
        l.flow ?? "",
        l.spotting,
        l.pain ?? "",
        l.energy ?? "",
        l.sleep_minutes ?? "",
        l.water_ml ?? "",
        l.activity_minutes ?? "",
        l.symptom_status,
        l.notes ?? "",
      ]);
    }
    const csv = buildCsv(headers, rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="luvia-export-${dateStamp}.csv"`,
      },
    });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    schema: "luvia-export-v1.1",
    profile: profile ?? null,
    cyclePreferences: preferences ?? null,
    periodRecords: periods ?? [],
    dailyLogs: logs ?? [],
    derivedPredictions: predictions ?? [],
    privacyConsents: consents ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="luvia-export-${dateStamp}.json"`,
    },
  });
}
