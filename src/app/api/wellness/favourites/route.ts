import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

const favSchema = z.object({
  messageId: z.string().uuid(),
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

  const parsed = favSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid message ID."), 400);
  }

  const { error } = await supabase.from("favourite_messages").upsert(
    { user_id: user.id, message_id: parsed.data.messageId },
    { onConflict: "user_id,message_id" },
  );
  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Could not save favourite."), 500);
  }

  return jsonNoStore({ ok: true, messageId: parsed.data.messageId, favourited: true });
}

export async function DELETE(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const messageId = request.nextUrl.searchParams.get("messageId");
  if (!messageId || !z.string().uuid().safeParse(messageId).success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Valid messageId required."), 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  await supabase
    .from("favourite_messages")
    .delete()
    .eq("user_id", user.id)
    .eq("message_id", messageId);

  return jsonNoStore({ ok: true, messageId, favourited: false });
}
