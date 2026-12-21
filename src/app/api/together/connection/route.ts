import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const actionSchema = z.object({
  connectionId: z.string().uuid(),
  action: z.enum(["approve", "reject", "pause", "resume", "disconnect", "block"]),
});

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

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid connection action."), 400);
  }

  const { connectionId, action } = parsed.data;
  const admin = createSupabaseServerAdminClient();

  const { data: conn } = await admin
    .from("couple_connections")
    .select("*")
    .eq("id", connectionId)
    .maybeSingle();

  if (!conn || (conn.owner_id !== user.id && conn.partner_id !== user.id)) {
    return jsonNoStore(createSafeApiError("FORBIDDEN", "Connection not accessible."), 403);
  }

  const isOwner = conn.owner_id === user.id;
  const counterpartId = isOwner ? conn.partner_id : conn.owner_id;

  if (["approve", "pause", "resume"].includes(action) && !isOwner) {
    return jsonNoStore(
      createSafeApiError("FORBIDDEN", "Only the health data owner can perform this action."),
      403,
    );
  }

  let nextStatus = conn.status;
  const now = new Date().toISOString();

  if (action === "approve") {
    if (conn.status !== "awaiting_owner_approval") {
      return jsonNoStore(createSafeApiError("CONFLICT", "Connection cannot be approved right now."), 409);
    }
    const { error } = await supabase.rpc("approve_couple_connection" as never, {
      p_connection_id: connectionId,
    } as never);
    if (error) {
      return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to approve connection."), 500);
    }
    nextStatus = "active";
    await admin.from("notifications").insert({
      recipient_id: counterpartId,
      type: "connection_established",
      scheduled_at: now,
      status: "delivered",
      connection_id: connectionId,
      deduplication_key: `conn-approved-${connectionId}-${Date.now()}`,
    });
  } else if (action === "pause") {
    const { error } = await supabase.rpc("pause_couple_connection" as never, {
      p_connection_id: connectionId,
    } as never);
    if (error) {
      return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to pause sharing."), 500);
    }
    nextStatus = "paused";
  } else if (action === "resume") {
    const { error } = await supabase.rpc("resume_couple_connection" as never, {
      p_connection_id: connectionId,
    } as never);
    if (error) {
      return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to resume sharing."), 500);
    }
    nextStatus = "active";
  } else if (action === "reject" || action === "disconnect") {
    const { error } = await supabase.rpc("disconnect_couple_connection" as never, {
      p_connection_id: connectionId,
    } as never);
    if (error) {
      return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to disconnect."), 500);
    }
    nextStatus = "disconnected";
    // Do NOT send any notification explaining why sharing stopped (PRD FR-15).
  } else if (action === "block") {
    const { error } = await supabase.rpc("block_couple_connection" as never, {
      p_connection_id: connectionId,
    } as never);
    if (error) {
      return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to block connection."), 500);
    }
    nextStatus = "blocked";
  }

  return jsonNoStore({ ok: true, status: nextStatus });
}
