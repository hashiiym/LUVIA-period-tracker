import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { hmacHashSecret, normalizeConnectionCode } from "@/lib/together/crypto";
import { checkAndRecordRateLimit } from "@/lib/together/rate-limit";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { SHARING_SCOPES } from "@/types/domain";

const acceptSchema = z
  .object({
    code: z.string().trim().min(6).max(20).optional(),
    token: z.string().trim().min(20).max(128).optional(),
  })
  .refine((d) => Boolean(d.code || d.token), {
    message: "Enter a connection code or invitation link.",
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

  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Enter a valid connection code."),
      400,
    );
  }

  // Server-side rate limit against brute-force code guessing.
  const rate = await checkAndRecordRateLimit(supabase, user.id, "invite_accept");
  if (!rate.allowed) {
    return jsonNoStore(
      createSafeApiError(
        "RATE_LIMITED",
        `Too many attempts. Please wait ${rate.retryAfterMinutes} minutes before trying again.`,
      ),
      429,
    );
  }

  let lookupColumn: "code_hash" | "token_hash";
  let lookupHash: string;
  try {
    if (parsed.data.token) {
      lookupColumn = "token_hash";
      lookupHash = hmacHashSecret(parsed.data.token);
    } else {
      const normalized = normalizeConnectionCode(parsed.data.code ?? "");
      if (normalized.length !== 8) {
        return jsonNoStore(
          createSafeApiError("BAD_REQUEST", "Connection codes are 8 characters (XXXX-XXXX)."),
          400,
        );
      }
      lookupColumn = "code_hash";
      lookupHash = hmacHashSecret(normalized);
    }
  } catch {
    return jsonNoStore(
      createSafeApiError("INTERNAL_ERROR", "Invite token configuration missing on server."),
      500,
    );
  }

  const admin = createSupabaseServerAdminClient();
  const { data: invite } = await admin
    .from("couple_invites")
    .select("*")
    .eq(lookupColumn, lookupHash)
    .maybeSingle();

  if (!invite) {
    return jsonNoStore(
      createSafeApiError("NOT_FOUND", "Invalid or expired connection code."),
      404,
    );
  }
  if (invite.cancelled_at) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "This invitation was cancelled."),
      409,
    );
  }
  if (invite.accepted_at) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "This invitation has already been used."),
      409,
    );
  }
  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "This invitation has expired."),
      409,
    );
  }
  if (invite.owner_id === user.id) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "You cannot connect to your own account."),
      400,
    );
  }

  // Respect blocks in either direction.
  const { data: blockRow } = await admin
    .from("connection_safety_actions")
    .select("id")
    .eq("action", "block")
    .eq("status", "active")
    .or(
      `and(actor_id.eq.${user.id},subject_id.eq.${invite.owner_id}),and(actor_id.eq.${invite.owner_id},subject_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();

  if (blockRow) {
    return jsonNoStore(
      createSafeApiError("FORBIDDEN", "Unable to accept this invitation."),
      403,
    );
  }

  // Bidirectional mapping: health data owner is ALWAYS `owner_id`, partner is `partner_id`.
  const healthOwnerId =
    invite.initiator_role === "owner" ? invite.owner_id : user.id;
  const partnerId =
    invite.initiator_role === "owner" ? user.id : invite.owner_id;

  // Prevent duplicate live connections.
  const { data: existingLive } = await admin
    .from("couple_connections")
    .select("id")
    .or(`owner_id.eq.${healthOwnerId},partner_id.eq.${partnerId}`)
    .in("status", ["awaiting_owner_approval", "active", "paused"])
    .limit(1)
    .maybeSingle();

  if (existingLive) {
    return jsonNoStore(
      createSafeApiError(
        "CONFLICT",
        "One of these accounts already has an active or pending connection.",
      ),
      409,
    );
  }

  // Atomic single-use redemption: update only where accepted_at IS NULL AND cancelled_at IS NULL.
  const { data: claimed } = await admin
    .from("couple_invites")
    .update({
      accepted_by: user.id,
      accepted_at: new Date().toISOString(),
    })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .is("cancelled_at", null)
    .select("id")
    .maybeSingle();

  if (!claimed) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "This invitation was already redeemed."),
      409,
    );
  }

  const { data: conn, error: connErr } = await admin
    .from("couple_connections")
    .insert({
      owner_id: healthOwnerId,
      partner_id: partnerId,
      status: "awaiting_owner_approval",
      initiator_id: invite.owner_id,
      initiated_by_role: invite.initiator_role,
      consent_revision: 1,
    })
    .select("id, owner_id, partner_id, status, initiated_by_role")
    .single();

  if (connErr || !conn) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "Unable to establish pending connection."),
      409,
    );
  }

  await admin
    .from("couple_invites")
    .update({ connection_id: conn.id })
    .eq("id", invite.id);

  // Initialize ALL 9 scopes to FALSE (deny-by-default).
  await admin.from("sharing_permissions").upsert(
    SHARING_SCOPES.map((scope) => ({
      connection_id: conn.id,
      scope,
      enabled: false,
      consent_version: 1,
    })),
    { onConflict: "connection_id,scope" },
  );

  // Metadata-only audit log + discreet notification for health data owner.
  await admin.from("connection_audit_logs").insert({
    connection_id: conn.id,
    actor_id: user.id,
    action: "invite_accepted_awaiting_approval",
  });

  await admin.from("notifications").insert({
    recipient_id: healthOwnerId,
    type: "connection_invite_accepted",
    scheduled_at: new Date().toISOString(),
    status: "delivered",
    connection_id: conn.id,
    deduplication_key: `invite-accepted-${conn.id}`,
  });

  return jsonNoStore({
    connection: {
      id: conn.id,
      status: conn.status,
      isOwner: healthOwnerId === user.id,
    },
  });
}
