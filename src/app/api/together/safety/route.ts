import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const safetySchema = z.object({
  connectionId: z.string().uuid(),
  action: z.enum(["mute", "unmute", "report"]),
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

  const parsed = safetySchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid safety action."), 400);
  }

  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id")
    .eq("id", parsed.data.connectionId)
    .maybeSingle();

  if (!conn || (conn.owner_id !== user.id && conn.partner_id !== user.id)) {
    return jsonNoStore(createSafeApiError("FORBIDDEN", "Connection not accessible."), 403);
  }

  const subjectId = conn.owner_id === user.id ? conn.partner_id : conn.owner_id;

  if (parsed.data.action === "unmute") {
    const admin = createSupabaseServerAdminClient();
    await admin
      .from("connection_safety_actions")
      .delete()
      .eq("actor_id", user.id)
      .eq("subject_id", subjectId)
      .eq("action", "mute");
    return jsonNoStore({ ok: true, muted: false });
  }

  await supabase.from("connection_safety_actions").insert({
    actor_id: user.id,
    subject_id: subjectId,
    connection_id: conn.id,
    action: parsed.data.action,
    status: parsed.data.action === "report" ? "open" : "active",
  });

  return jsonNoStore({ ok: true, action: parsed.data.action });
}
