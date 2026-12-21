import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { updatePreferencesSchema } from "@/features/periods/schemas";
import { recomputeAndPersistPrediction } from "@/features/periods/service";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function PATCH(request: NextRequest) {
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

  const parsed = updatePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Check your preferences and try again.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const d = parsed.data;

  if (d.nickname !== undefined || d.timezone !== undefined) {
    const profileUpdate: { nickname?: string | null; timezone?: string } = {};
    if (d.nickname !== undefined) profileUpdate.nickname = d.nickname;
    if (d.timezone !== undefined) profileUpdate.timezone = d.timezone;
    await supabase.from("profiles").update(profileUpdate).eq("id", user.id);
  }

  const prefUpdate: {
    usual_cycle_length?: number | null;
    usual_period_duration?: number | null;
    regularity?: "regular" | "somewhat_irregular" | "irregular" | "unknown" | null;
    prediction_mode?: "active" | "paused";
    show_fertility_estimates?: boolean;
    week_start?: 0 | 1;
  } = {};
  if (d.usualCycleLength !== undefined) prefUpdate.usual_cycle_length = d.usualCycleLength;
  if (d.usualPeriodDuration !== undefined) {
    prefUpdate.usual_period_duration = d.usualPeriodDuration;
  }
  if (d.regularity !== undefined) prefUpdate.regularity = d.regularity;
  if (d.predictionMode !== undefined) prefUpdate.prediction_mode = d.predictionMode;
  if (d.showFertilityEstimates !== undefined) {
    prefUpdate.show_fertility_estimates = d.showFertilityEstimates;
  }
  if (d.weekStart !== undefined) prefUpdate.week_start = d.weekStart;

  if (Object.keys(prefUpdate).length > 0) {
    const { data: existing } = await supabase
      .from("cycle_preferences")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing) {
      await supabase.from("cycle_preferences").update(prefUpdate).eq("user_id", user.id);
    } else {
      await supabase.from("cycle_preferences").insert({ user_id: user.id, ...prefUpdate });
    }
  }

  const result = await recomputeAndPersistPrediction(supabase, user.id, true);
  return jsonNoStore(result);
}
