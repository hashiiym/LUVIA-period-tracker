import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError, localDateSchema } from "@/lib/validation/schemas";

const shareSchema = z.discriminatedUnion("category", [
  z.object({
    localDate: localDateSchema,
    category: z.literal("mood"),
    mood: z.string().trim().min(1).max(40),
  }),
  z.object({
    localDate: localDateSchema,
    category: z.literal("symptoms"),
    symptoms: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  }),
]);

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

function endOfUtcDayIso(localDate: string): string {
  // Default generous end-of-day expiry <= 24h from now for daily entries.
  const [y, m, d] = localDate.split("-").map(Number);
  const candidate = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 23, 59, 59));
  const minExpiry = new Date(Date.now() + 60 * 60 * 1000);
  return (candidate.getTime() > minExpiry.getTime() ? candidate : minExpiry).toISOString();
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

  const parsed = shareSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid share payload."), 400);
  }

  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status")
    .eq("owner_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!conn) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "Connect with a partner before sharing daily updates."),
      409,
    );
  }

  const requiredScope =
    parsed.data.category === "mood" ? "mood_today" : "selected_symptoms";

  const { data: perm } = await supabase
    .from("sharing_permissions")
    .select("enabled")
    .eq("connection_id", conn.id)
    .eq("scope", requiredScope)
    .maybeSingle();

  if (!perm?.enabled) {
    return jsonNoStore(
      createSafeApiError(
        "FORBIDDEN",
        `Enable the "${requiredScope === "mood_today" ? "Explicitly shared mood" : "Selected symptoms"}" permission in Together first.`,
      ),
      403,
    );
  }

  const expiresAt = endOfUtcDayIso(parsed.data.localDate);
  const payload =
    parsed.data.category === "mood"
      ? { mood: parsed.data.mood }
      : { symptoms: parsed.data.symptoms };

  const { error } = await supabase.from("shared_daily_entries").upsert(
    {
      connection_id: conn.id,
      owner_id: user.id,
      local_date: parsed.data.localDate,
      category: parsed.data.category,
      payload,
      expires_at: expiresAt,
      withdrawn_at: null,
    },
    { onConflict: "connection_id,local_date,category" },
  );

  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to share daily entry."), 500);
  }

  await supabase.from("connection_audit_logs").insert({
    connection_id: conn.id,
    actor_id: user.id,
    action: parsed.data.category === "mood" ? "mood_shared" : "symptoms_shared",
    scope: requiredScope,
  });

  return jsonNoStore({ ok: true, expiresAt });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const category = request.nextUrl.searchParams.get("category");
  if (category !== "mood" && category !== "symptoms") {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Valid category required."), 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  await supabase
    .from("shared_daily_entries")
    .update({ withdrawn_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .eq("category", category)
    .is("withdrawn_at", null);

  return jsonNoStore({ ok: true });
}
