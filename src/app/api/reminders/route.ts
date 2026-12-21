import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const timeRegex = /^\d{2}:\d{2}(:\d{2})?$/;

const reminderPatchSchema = z.object({
  type: z.enum(["period_estimate", "daily_checkin", "partner_checkin"]),
  enabled: z.boolean(),
  leadDays: z.number().int().min(0).max(14).optional(),
  timeOfDay: z.string().regex(timeRegex).optional(),
  quietStart: z.string().regex(timeRegex).nullable().optional(),
  quietEnd: z.string().regex(timeRegex).nullable().optional(),
  discreetMode: z.boolean().optional(),
});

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

  const { data: rows } = await supabase
    .from("reminder_preferences")
    .select("id, type, time_of_day, lead_days, quiet_start, quiet_end, enabled, discreet_mode")
    .eq("user_id", user.id);

  return jsonNoStore({ reminders: rows ?? [] });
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

  const parsed = reminderPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Invalid reminder preference."),
      400,
    );
  }

  const { data: existing } = await supabase
    .from("reminder_preferences")
    .select("id")
    .eq("user_id", user.id)
    .eq("type", parsed.data.type)
    .maybeSingle();

  const values = {
    enabled: parsed.data.enabled,
    lead_days: parsed.data.leadDays ?? 2,
    time_of_day: parsed.data.timeOfDay ?? "09:00",
    quiet_start: parsed.data.quietStart ?? null,
    quiet_end: parsed.data.quietEnd ?? null,
    // Keep discreet wording on by default (zero health values on lock screens).
    discreet_mode: parsed.data.discreetMode ?? true,
  };

  if (existing) {
    await supabase
      .from("reminder_preferences")
      .update(values)
      .eq("id", existing.id)
      .eq("user_id", user.id);
  } else {
    await supabase
      .from("reminder_preferences")
      .insert({ user_id: user.id, type: parsed.data.type, ...values });
  }

  return jsonNoStore({ ok: true, type: parsed.data.type, ...values });
}
