import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { onboardingSubmitSchema } from "@/features/periods/schemas";
import { recomputeAndPersistPrediction } from "@/features/periods/service";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { daysBetweenLocalDates, todayInTimezone } from "@/lib/cycle-engine/local-date";
import {
  isInvitePath,
  POST_AUTH_NEXT_COOKIE,
  sanitizeInternalNextPath,
} from "@/lib/security/redirects";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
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

  const parsed = onboardingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Please complete the required onboarding fields.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const data = parsed.data;
  const today = todayInTimezone(data.timezone);

  if (data.lastPeriodStart && daysBetweenLocalDates(data.lastPeriodStart, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Confirmed period start dates cannot be in the future."),
      400,
    );
  }

  if (
    data.lastPeriodStart &&
    data.lastPeriodEnd &&
    daysBetweenLocalDates(data.lastPeriodStart, data.lastPeriodEnd) < 0
  ) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "End date must be on or after start date."),
      400,
    );
  }

  // 1. Upsert private profile (explicit onConflict on PK)
  const { error: profileErr } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      nickname: data.nickname || null,
      timezone: data.timezone,
      locale: "en",
      adult_eligible: true,
      onboarding_completed: true,
    },
    { onConflict: "id" },
  );

  if (profileErr) {
    // Log error code only — never PII, emails, or health values.
    console.error("[onboarding] profile_upsert_failed", {
      code: profileErr.code ?? "UNKNOWN",
    });
    const safeCode =
      profileErr.code && /^(42P01|42501|42703|23503|PGRST\d+)$/.test(profileErr.code)
        ? ` (${profileErr.code})`
        : "";
    return jsonNoStore(
      createSafeApiError("INTERNAL_ERROR", `Unable to save profile.${safeCode}`),
      500,
    );
  }

  // 2. Record adult eligibility & privacy consent
  const { error: consentErr } = await supabase.from("privacy_consents").insert([
    { user_id: user.id, consent_type: "adult_eligibility", policy_version: "v1.1" },
    { user_id: user.id, consent_type: "privacy_notice", policy_version: "v1.1" },
  ]);

  if (consentErr) {
    console.error("[onboarding] consent_insert_failed", {
      code: consentErr.code ?? "UNKNOWN",
    });
  }

  // 3. Upsert cycle preferences only for personal mode (partner requires zero menstrual history)
  if (data.role === "personal") {
    const { error: prefErr } = await supabase.from("cycle_preferences").upsert({
      user_id: user.id,
      usual_cycle_length: data.usualCycleLength ?? null,
      usual_period_duration: data.usualPeriodDuration ?? null,
      regularity: data.regularity ?? null,
      goal: data.goal ?? null,
      prediction_mode: "active",
      show_fertility_estimates: false,
      week_start: 1,
      source_revision: 1,
    });

    if (prefErr) {
      return jsonNoStore(
        createSafeApiError("INTERNAL_ERROR", "Unable to save cycle preferences."),
        500,
      );
    }

    if (data.lastPeriodStart) {
      await supabase.from("period_records").insert({
        user_id: user.id,
        start_date: data.lastPeriodStart,
        end_date: data.lastPeriodEnd ?? null,
      });
    }

    await recomputeAndPersistPrediction(supabase, user.id, false);
  }

  // Preserve any pending invite link path cleanly after onboarding (never auto-approved).
  const rawCookieNext = request.cookies.get(POST_AUTH_NEXT_COOKIE)?.value;
  const decodedNext = rawCookieNext ? decodeURIComponent(rawCookieNext) : null;
  const safeNext = sanitizeInternalNextPath(decodedNext);
  const redirectTo =
    safeNext && isInvitePath(safeNext)
      ? safeNext
      : data.role === "partner"
        ? "/partner/today"
        : "/today";

  const response = jsonNoStore({ ok: true, redirectTo });
  response.cookies.set(POST_AUTH_NEXT_COOKIE, "", {
    path: "/",
    maxAge: 0,
    sameSite: "lax",
  });
  return response;
}
