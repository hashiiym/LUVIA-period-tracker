import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const deleteSchema = z.object({
  confirm: z.literal("DELETE"),
});

/**
 * Transactional-best-effort Account Deletion (PRD FR-08 & §9).
 * Requires explicit "DELETE" confirmation and recent sign-in (<= 24 hours).
 * Immediately disconnects live connections, cancels pending reminders,
 * cascades active personal records, and removes auth.users record.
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

  if (!deleteSchema.safeParse(body).success) {
    return NextResponse.json(
      createSafeApiError("BAD_REQUEST", 'Type "DELETE" to confirm account deletion.'),
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  // Require recent authentication (last sign-in within 24 hours).
  const lastSignInMs = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0;
  const maxAgeMs = 24 * 60 * 60 * 1000;
  if (!lastSignInMs || Date.now() - lastSignInMs > maxAgeMs) {
    return NextResponse.json(
      createSafeApiError(
        "FORBIDDEN",
        "Please sign out and sign back in right before deleting your account.",
      ),
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const admin = createSupabaseServerAdminClient();
  const now = new Date().toISOString();

  // Immediately revoke any live couple connections & cancel pending connection reminders.
  const { data: conns } = await admin
    .from("couple_connections")
    .select("id")
    .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
    .in("status", ["awaiting_owner_approval", "active", "paused"]);

  const connIds = (conns ?? []).map((c) => c.id);
  if (connIds.length > 0) {
    await Promise.all([
      admin
        .from("couple_connections")
        .update({ status: "disconnected", ended_at: now })
        .in("id", connIds),
      admin
        .from("sharing_permissions")
        .update({ enabled: false, revoked_at: now })
        .in("connection_id", connIds),
      admin
        .from("notifications")
        .update({ status: "cancelled" })
        .in("connection_id", connIds)
        .eq("status", "pending"),
    ]);
  }

  // Delete auth.users record (cascades profiles, period_records, daily_logs, predictions, etc.).
  const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return NextResponse.json(
      createSafeApiError("INTERNAL_ERROR", "Unable to delete account right now."),
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
