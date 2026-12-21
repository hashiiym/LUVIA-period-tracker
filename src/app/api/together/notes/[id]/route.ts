import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const uuidSchema = z.string().uuid();
const patchNoteSchema = z.object({
  action: z.enum(["hide", "react"]),
  reaction: z.enum(["heart", "hug", "smile"]).nullable().optional(),
});

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid note ID."), 400);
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

  const parsed = patchNoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid note action."), 400);
  }

  const { data: note } = await supabase
    .from("love_notes")
    .select("id, sender_id, recipient_id")
    .eq("id", id)
    .maybeSingle();

  if (!note || (note.sender_id !== user.id && note.recipient_id !== user.id)) {
    return jsonNoStore(createSafeApiError("NOT_FOUND", "Note not found."), 404);
  }

  const now = new Date().toISOString();
  if (parsed.data.action === "hide") {
    const patch =
      note.sender_id === user.id ? { sender_hidden_at: now } : { recipient_hidden_at: now };
    await supabase.from("love_notes").update(patch).eq("id", id);
    return jsonNoStore({ ok: true });
  }

  if (note.recipient_id !== user.id) {
    return jsonNoStore(
      createSafeApiError("FORBIDDEN", "Only the recipient can react to this note."),
      403,
    );
  }
  const nextReaction = parsed.data.reaction ?? null;
  await supabase
    .from("love_notes")
    .update({
      reaction: nextReaction,
      reacted_at: nextReaction ? now : null,
    })
    .eq("id", id);

  return jsonNoStore({ ok: true, reaction: nextReaction });
}
