import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError, sharingScopeSchema } from "@/lib/validation/schemas";

const patchSchema = z.object({
  connectionId: z.string().uuid(),
  scope: sharingScopeSchema,
  enabled: z.boolean(),
});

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

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid permission update."), 400);
  }

  const { connectionId, scope, enabled } = parsed.data;

  // Verify caller is the health data owner of a live connection.
  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, status")
    .eq("id", connectionId)
    .eq("owner_id", user.id)
    .in("status", ["awaiting_owner_approval", "active", "paused"])
    .maybeSingle();

  if (!conn) {
    return jsonNoStore(createSafeApiError("FORBIDDEN", "Not authorized to manage these scopes."), 403);
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("sharing_permissions").upsert(
    {
      connection_id: connectionId,
      scope,
      enabled,
      granted_at: enabled ? now : null,
      revoked_at: enabled ? null : now,
      consent_version: 1,
    },
    { onConflict: "connection_id,scope" },
  );

  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to update permission."), 500);
  }

  // Run side-effects (withdrawal + metadata-only audit log) concurrently.
  const sideEffects: PromiseLike<unknown>[] = [
    supabase.from("connection_audit_logs").insert({
      connection_id: connectionId,
      actor_id: user.id,
      action: enabled ? "scope_enabled" : "scope_revoked",
      scope,
    }),
  ];

  if (!enabled && (scope === "mood_today" || scope === "selected_symptoms")) {
    sideEffects.push(
      supabase
        .from("shared_daily_entries")
        .update({ withdrawn_at: now })
        .eq("connection_id", connectionId)
        .eq("category", scope === "mood_today" ? "mood" : "symptoms")
        .is("withdrawn_at", null),
    );
  }
  if (!enabled && scope === "care_preference") {
    sideEffects.push(
      supabase
        .from("care_requests")
        .update({ withdrawn_at: now })
        .eq("connection_id", connectionId)
        .is("withdrawn_at", null),
    );
  }

  await Promise.all(sideEffects);

  return jsonNoStore({ ok: true, scope, enabled, updatedAt: now });
}
