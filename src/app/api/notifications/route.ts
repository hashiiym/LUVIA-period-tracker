import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const NOTIFICATION_LABELS: Record<string, string> = {
  connection_invite_accepted: "Someone accepted your Luvia connection invite. Review to approve.",
  connection_established: "Your Luvia Together connection is active.",
  love_note_received: "You have a new Love Note.",
  care_request_shared: "You have a Luvia update.",
  period_reminder: "You have a Luvia update.",
};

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
    .from("notifications")
    .select("id, type, scheduled_at, read_at, status")
    .eq("recipient_id", user.id)
    .neq("status", "cancelled")
    .order("scheduled_at", { ascending: false })
    .limit(20);

  return jsonNoStore({
    notifications: (rows ?? []).map((r) => ({
      id: r.id,
      type: r.type,
      // Strictly discreet wording — zero private health values or names.
      message: NOTIFICATION_LABELS[r.type] ?? "You have a Luvia update.",
      scheduledAt: r.scheduled_at,
      readAt: r.read_at,
    })),
  });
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

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = z.object({ id: z.string().uuid().optional() }).safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid notification ID."), 400);
  }

  const now = new Date().toISOString();
  let query = supabase
    .from("notifications")
    .update({ read_at: now })
    .eq("recipient_id", user.id)
    .is("read_at", null);

  if (parsed.data.id) {
    query = query.eq("id", parsed.data.id);
  }
  await query;

  return jsonNoStore({ ok: true });
}
