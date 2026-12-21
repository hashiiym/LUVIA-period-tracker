import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { careRequestOptionSchema, createSafeApiError } from "@/lib/validation/schemas";

const createCareSchema = z.object({
  selections: z.array(careRequestOptionSchema).min(1, "Pick at least one preference.").max(8),
  sharedText: z.string().trim().max(280).nullable().optional(),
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

  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, status")
    .eq("owner_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!conn) {
    return jsonNoStore({ careRequest: null });
  }

  const { data: care } = await supabase
    .from("care_requests")
    .select("id, selections, shared_text, shared_at, expires_at")
    .eq("connection_id", conn.id)
    .is("withdrawn_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  return jsonNoStore({ careRequest: care ?? null });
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

  const parsed = createCareSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Choose at least one care preference.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status")
    .eq("owner_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!conn) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "No active connection found to share care requests."),
      409,
    );
  }

  const { data: perm } = await supabase
    .from("sharing_permissions")
    .select("enabled")
    .eq("connection_id", conn.id)
    .eq("scope", "care_preference")
    .maybeSingle();

  if (!perm?.enabled) {
    return jsonNoStore(
      createSafeApiError(
        "FORBIDDEN",
        'Enable the "Daily care requests" permission before sharing what you need today.',
      ),
      403,
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 18 * 60 * 60 * 1000).toISOString();

  // Withdraw any existing active care request so only one current request exists.
  await supabase
    .from("care_requests")
    .update({ withdrawn_at: now.toISOString() })
    .eq("connection_id", conn.id)
    .is("withdrawn_at", null);

  const { data: created, error } = await supabase
    .from("care_requests")
    .insert({
      connection_id: conn.id,
      owner_id: user.id,
      selections: parsed.data.selections,
      shared_text: parsed.data.sharedText || null,
      expires_at: expiresAt,
    })
    .select("id, selections, shared_text, shared_at, expires_at")
    .single();

  if (error || !created) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to share care request."), 500);
  }

  // Discreet in-app notification for partner (no private details).
  await supabase.from("notifications").insert({
    recipient_id: conn.partner_id,
    type: "care_request_shared",
    scheduled_at: now.toISOString(),
    status: "delivered",
    connection_id: conn.id,
    deduplication_key: `care-${created.id}`,
  });

  return jsonNoStore({ careRequest: created }, 201);
}

export async function DELETE() {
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

  await supabase
    .from("care_requests")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .is("withdrawn_at", null);

  return jsonNoStore({ ok: true });
}
