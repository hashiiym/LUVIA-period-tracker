import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { getPublicEnv, isSupabaseConfigured } from "@/config/env";
import { generateInviteSecrets } from "@/lib/together/crypto";
import { checkAndRecordRateLimit } from "@/lib/together/rate-limit";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const createInviteSchema = z.object({
  initiatorRole: z.enum(["owner", "partner"]).default("owner"),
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

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid invite request."), 400);
  }

  const rate = await checkAndRecordRateLimit(supabase, user.id, "invite_create");
  if (!rate.allowed) {
    return jsonNoStore(
      createSafeApiError(
        "RATE_LIMITED",
        `Too many invite codes generated. Try again in ${rate.retryAfterMinutes} minutes.`,
      ),
      429,
    );
  }

  // Prevent generating a new invite when user already has a live connection in the same role.
  const { data: existingLive } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status")
    .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
    .in("status", ["awaiting_owner_approval", "active", "paused"])
    .limit(1)
    .maybeSingle();

  if (existingLive) {
    return jsonNoStore(
      createSafeApiError(
        "CONFLICT",
        "You already have an active or pending connection. Disconnect before creating a new invite.",
      ),
      409,
    );
  }

  let secrets: ReturnType<typeof generateInviteSecrets>;
  try {
    secrets = generateInviteSecrets();
  } catch {
    return jsonNoStore(
      createSafeApiError(
        "INTERNAL_ERROR",
        "Invite token configuration (INVITE_TOKEN_PEPPER) is missing on the server.",
      ),
      500,
    );
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  let admin: ReturnType<typeof createSupabaseServerAdminClient>;
  try {
    admin = createSupabaseServerAdminClient();
  } catch {
    return jsonNoStore(
      createSafeApiError(
        "INTERNAL_ERROR",
        "Server credential (SUPABASE_SERVICE_ROLE_KEY) is missing on the server.",
      ),
      500,
    );
  }

  // Cancel any earlier unused invites created by this user.
  await admin
    .from("couple_invites")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .is("accepted_at", null)
    .is("cancelled_at", null);

  const { data: inserted, error } = await admin
    .from("couple_invites")
    .insert({
      owner_id: user.id,
      initiator_role: parsed.data.initiatorRole,
      token_hash: secrets.linkTokenHash,
      code_hash: secrets.codeHash,
      code_expires_at: expiresAt,
      expires_at: expiresAt,
    })
    .select("id, initiator_role, expires_at, created_at")
    .single();

  if (error || !inserted) {
    // Log error code only — never tokens, codes, pepper, or user PII.
    console.error("[invites] insert_failed", { code: error?.code ?? "UNKNOWN" });
    const safeCode =
      error?.code && /^(42P01|42501|42703|23503|23505|PGRST\d+)$/.test(error.code)
        ? ` (${error.code})`
        : "";
    return jsonNoStore(
      createSafeApiError("INTERNAL_ERROR", `Unable to create invitation.${safeCode}`),
      500,
    );
  }

  const env = getPublicEnv();
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const targetPath =
    parsed.data.initiatorRole === "partner" ? "/together" : "/partner/settings";
  // Never include user IDs, names, or health info in invite URLs.
  const inviteUrl = `${baseUrl}${targetPath}?invite=${encodeURIComponent(secrets.linkToken)}`;

  // Plaintext code and link token are returned ONCE to the creator and never stored or logged.
  return jsonNoStore(
    {
      invite: {
        id: inserted.id,
        initiatorRole: inserted.initiator_role,
        expiresAt: inserted.expires_at,
        code: secrets.displayCode,
        inviteUrl,
      },
    },
    201,
  );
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

  const admin = createSupabaseServerAdminClient();
  await admin
    .from("couple_invites")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("owner_id", user.id)
    .is("accepted_at", null)
    .is("cancelled_at", null);

  return jsonNoStore({ ok: true });
}
