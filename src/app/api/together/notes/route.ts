import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServerAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/config/env";
import { checkAndRecordRateLimit } from "@/lib/together/rate-limit";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError, loveNoteBodySchema } from "@/lib/validation/schemas";
import type { LoveNoteDTO } from "@/types/domain";

const sendNoteSchema = z.object({
  body: loveNoteBodySchema,
  messageType: z.enum(["text", "hug", "heart", "suggestion"]).default("text"),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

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

  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(10, rawLimit)) : 50;
  const before = request.nextUrl.searchParams.get("before");

  // Only active/paused connections can view ongoing conversation history.
  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status")
    .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
    .in("status", ["active", "paused"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!conn) {
    return jsonNoStore({ connection: null, counterpartNickname: null, notes: [], hasMore: false });
  }

  const counterpartId = conn.owner_id === user.id ? conn.partner_id : conn.owner_id;
  let notesQuery = supabase
    .from("love_notes")
    .select(
      "id, connection_id, sender_id, recipient_id, body, message_type, sent_at, read_at, reaction, reacted_at, sender_hidden_at, recipient_hidden_at",
    )
    .eq("connection_id", conn.id)
    .order("sent_at", { ascending: false })
    .limit(limit + 1);

  if (before && !Number.isNaN(Date.parse(before))) {
    notesQuery = notesQuery.lt("sent_at", before);
  }

  const [{ data: counterpartProfile }, { data: rawRows }] = await Promise.all([
    supabase.from("profiles").select("nickname").eq("id", counterpartId).maybeSingle(),
    notesQuery,
  ]);

  const hasMore = (rawRows?.length ?? 0) > limit;
  const rows = (rawRows ?? []).slice(0, limit).reverse();

  const notes: LoveNoteDTO[] = rows
    .filter((r) =>
      r.sender_id === user.id ? !r.sender_hidden_at : !r.recipient_hidden_at,
    )
    .map((r) => ({
      id: r.id,
      connectionId: r.connection_id,
      senderId: r.sender_id,
      recipientId: r.recipient_id,
      body: r.body,
      messageType: r.message_type,
      sentAt: r.sent_at,
      readAt: r.read_at,
      reaction: r.reaction,
      reactedAt: r.reacted_at,
      isMine: r.sender_id === user.id,
    }));

  // Mark unread incoming notes as read concurrently without blocking pagination.
  const unreadIds = rows
    .filter((r) => r.recipient_id === user.id && !r.read_at)
    .map((r) => r.id);
  if (unreadIds.length > 0) {
    void supabase
      .from("love_notes")
      .update({ read_at: new Date().toISOString() })
      .in("id", unreadIds);
  }

  return jsonNoStore({
    connection: { id: conn.id, status: conn.status, isOwner: conn.owner_id === user.id },
    counterpartNickname: counterpartProfile?.nickname || "Partner",
    notes,
    hasMore,
  });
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

  const parsed = sendNoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Messages must be 1–500 characters of plain text.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const rate = await checkAndRecordRateLimit(supabase, user.id, "love_note");
  if (!rate.allowed) {
    return jsonNoStore(
      createSafeApiError(
        "RATE_LIMITED",
        `You're sending messages too quickly. Wait ${rate.retryAfterMinutes} minutes.`,
      ),
      429,
    );
  }

  const { data: conn } = await supabase
    .from("couple_connections")
    .select("id, owner_id, partner_id, status")
    .or(`owner_id.eq.${user.id},partner_id.eq.${user.id}`)
    .eq("status", "active")
    .maybeSingle();

  if (!conn) {
    return jsonNoStore(
      createSafeApiError("CONFLICT", "Messaging is only available while connected."),
      409,
    );
  }

  // Participants are ALWAYS derived server-side — never trusted from client input.
  const recipientId = conn.owner_id === user.id ? conn.partner_id : conn.owner_id;

  const admin = createSupabaseServerAdminClient();
  // Block/mute check (do not allow sending if recipient blocked sender).
  const { data: blockRow } = await admin
    .from("connection_safety_actions")
    .select("id")
    .eq("action", "block")
    .eq("status", "active")
    .or(
      `and(actor_id.eq.${recipientId},subject_id.eq.${user.id}),and(actor_id.eq.${user.id},subject_id.eq.${recipientId})`,
    )
    .limit(1)
    .maybeSingle();

  if (blockRow) {
    return jsonNoStore(createSafeApiError("FORBIDDEN", "Message could not be delivered."), 403);
  }

  const idempotencyKey =
    parsed.data.idempotencyKey ?? `note-${user.id}-${crypto.randomUUID()}`;

  // Check idempotency key to prevent duplicate sends on retry.
  const { data: existing } = await admin
    .from("love_notes")
    .select("*")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();

  if (existing && existing.sender_id === user.id) {
    return jsonNoStore({
      note: {
        id: existing.id,
        connectionId: existing.connection_id,
        senderId: existing.sender_id,
        recipientId: existing.recipient_id,
        body: existing.body,
        messageType: existing.message_type,
        sentAt: existing.sent_at,
        readAt: existing.read_at,
        reaction: existing.reaction,
        reactedAt: existing.reacted_at,
        isMine: true,
      },
    });
  }

  const { data: created, error } = await admin
    .from("love_notes")
    .insert({
      connection_id: conn.id,
      sender_id: user.id,
      recipient_id: recipientId,
      body: parsed.data.body,
      message_type: parsed.data.messageType,
      idempotency_key: idempotencyKey,
    })
    .select("*")
    .single();

  if (error || !created) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to send note."), 500);
  }

  // Respect mute preference before creating an in-app notification.
  const { data: muteRow } = await admin
    .from("connection_safety_actions")
    .select("id")
    .eq("actor_id", recipientId)
    .eq("subject_id", user.id)
    .eq("action", "mute")
    .eq("status", "active")
    .maybeSingle();

  if (!muteRow) {
    await admin.from("notifications").insert({
      recipient_id: recipientId,
      type: "love_note_received",
      scheduled_at: new Date().toISOString(),
      status: "delivered",
      connection_id: conn.id,
      deduplication_key: `note-notif-${created.id}`,
    });
  }

  return jsonNoStore(
    {
      note: {
        id: created.id,
        connectionId: created.connection_id,
        senderId: created.sender_id,
        recipientId: created.recipient_id,
        body: created.body,
        messageType: created.message_type,
        sentAt: created.sent_at,
        readAt: created.read_at,
        reaction: created.reaction,
        reactedAt: created.reacted_at,
        isMine: true,
      },
    },
    201,
  );
}
