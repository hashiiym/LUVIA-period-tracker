import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { SHARING_SCOPES, type SharingPermissionMap } from "@/types/domain";
import { createDefaultSharingPermissions } from "@/features/sharing/permissions";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function GET(request: NextRequest) {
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

  const modeParam = request.nextUrl.searchParams.get("mode");
  const mode = modeParam === "partner" ? "partner" : "owner";
  const parsedMode = z.enum(["owner", "partner"]).safeParse(mode);
  if (!parsedMode.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid mode."), 400);
  }

  // Fetch latest relevant live connection (or most recent terminal one for status display).
  const { data: liveConns } = await supabase
    .from("couple_connections")
    .select("*")
    .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
    .in("status", ["awaiting_owner_approval", "active", "paused"])
    .order("updated_at", { ascending: false })
    .limit(5);

  const connection =
    (liveConns ?? []).find((c) =>
      mode === "owner" ? c.owner_id === user.id : c.partner_id === user.id,
    ) ??
    (liveConns ?? [])[0] ??
    null;

  // Fetch active unused invite created by current user (never exposes token_hash or code_hash).
  const { data: activeInvite } = await supabase
    .from("couple_invites")
    .select("id, initiator_role, expires_at, created_at")
    .eq("owner_id", user.id)
    .is("accepted_at", null)
    .is("cancelled_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let partnerNickname: string | null = null;
  const permissions: SharingPermissionMap = createDefaultSharingPermissions();
  let isOwnerOfConnection = false;

  if (connection) {
    isOwnerOfConnection = connection.owner_id === user.id;
    const counterpartId = isOwnerOfConnection ? connection.partner_id : connection.owner_id;

    const [{ data: counterpartProfile }, { data: permRows }] = await Promise.all([
      supabase.from("profiles").select("nickname").eq("id", counterpartId).maybeSingle(),
      supabase
        .from("sharing_permissions")
        .select("scope, enabled")
        .eq("connection_id", connection.id),
    ]);

    partnerNickname = counterpartProfile?.nickname || (isOwnerOfConnection ? "Partner" : "My partner");

    for (const row of permRows ?? []) {
      if ((SHARING_SCOPES as readonly string[]).includes(row.scope)) {
        permissions[row.scope] = Boolean(row.enabled);
      }
    }
  }

  // Unread love notes & notifications count
  const [{ count: unreadNotes }, { count: unreadNotifications }] = await Promise.all([
    supabase
      .from("love_notes")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .is("read_at", null)
      .is("recipient_hidden_at", null),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .is("read_at", null)
      .neq("status", "cancelled"),
  ]);

  return jsonNoStore({
    userId: user.id,
    connection: connection
      ? {
          id: connection.id,
          status: connection.status,
          isOwner: isOwnerOfConnection,
          initiatedByRole: connection.initiated_by_role,
          counterpartNickname: partnerNickname,
          approvedAt: connection.approved_at,
          pausedAt: connection.paused_at,
          consentRevision: connection.consent_revision,
        }
      : null,
    activeInvite: activeInvite
      ? {
          id: activeInvite.id,
          initiatorRole: activeInvite.initiator_role,
          expiresAt: activeInvite.expires_at,
          createdAt: activeInvite.created_at,
        }
      : null,
    permissions,
    unreadNotes: unreadNotes ?? 0,
    unreadNotifications: unreadNotifications ?? 0,
  });
}
