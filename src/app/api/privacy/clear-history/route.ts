import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const confirmSchema = z.object({
  confirm: z.literal("CLEAR"),
});

/**
 * Clears owner's tracking history, derived forecasts, active shared snapshots,
 * care requests, and pending health notifications. Keeps the account active.
 */
export async function POST(request: NextRequest) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      createSafeApiError("BAD_REQUEST", "Invalid JSON payload."),
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!confirmSchema.safeParse(body).success) {
    return NextResponse.json(
      createSafeApiError("BAD_REQUEST", 'Type "CLEAR" to confirm clearing history.'),
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const now = new Date().toISOString();

  await Promise.all([
    supabase.from("daily_logs").delete().eq("user_id", user.id),
    supabase.from("period_records").delete().eq("user_id", user.id),
    supabase.from("predictions").delete().eq("user_id", user.id),
    supabase
      .from("shared_daily_entries")
      .update({ withdrawn_at: now })
      .eq("owner_id", user.id)
      .is("withdrawn_at", null),
    supabase
      .from("care_requests")
      .update({ withdrawn_at: now })
      .eq("owner_id", user.id)
      .is("withdrawn_at", null),
    supabase
      .from("notifications")
      .update({ status: "cancelled" })
      .eq("recipient_id", user.id)
      .eq("status", "pending"),
  ]);

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
