import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { createPeriodSchema } from "@/features/periods/schemas";
import { recomputeAndPersistPrediction } from "@/features/periods/service";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { daysBetweenLocalDates, todayInTimezone } from "@/lib/cycle-engine/local-date";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function GET() {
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

  const { data: periods, error } = await supabase
    .from("period_records")
    .select("id, start_date, end_date, private_notes, created_at, updated_at")
    .eq("user_id", user.id)
    .order("start_date", { ascending: false });

  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to load period records."), 500);
  }

  return jsonNoStore({ periods: periods ?? [] });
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

  const parsed = createPeriodSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Check your period dates and try again.",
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

  if (daysBetweenLocalDates(parsed.data.startDate, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Confirmed period start dates cannot be in the future."),
      400,
    );
  }
  if (parsed.data.endDate && daysBetweenLocalDates(parsed.data.endDate, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Confirmed period end dates cannot be in the future."),
      400,
    );
  }

  const { data: created, error } = await supabase
    .from("period_records")
    .insert({
      user_id: user.id,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate ?? null,
      private_notes: parsed.data.privateNotes ?? null,
    })
    .select("id, start_date, end_date, private_notes, created_at, updated_at")
    .single();

  if (error) {
    if (error.code === "23P01") {
      return jsonNoStore(
        createSafeApiError("CONFLICT", "These dates overlap an existing period record."),
        409,
      );
    }
    if (error.code === "23505") {
      return jsonNoStore(
        createSafeApiError(
          "CONFLICT",
          "You already have an ongoing period. End it before starting a new ongoing record.",
        ),
        409,
      );
    }
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to save period record."), 500);
  }

  const { prediction, sourceRevision } = await recomputeAndPersistPrediction(
    supabase,
    user.id,
    true,
  );

  return jsonNoStore({ period: created, prediction, sourceRevision }, 201);
}
