import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { updatePeriodSchema } from "@/features/periods/schemas";
import { recomputeAndPersistPrediction } from "@/features/periods/service";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";
import { daysBetweenLocalDates, todayInTimezone } from "@/lib/cycle-engine/local-date";

const uuidSchema = z.string().uuid();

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
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid period record ID."), 400);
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

  const parsed = updatePeriodSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      createSafeApiError(
        "BAD_REQUEST",
        "Check your updated period dates.",
        parsed.error.flatten().fieldErrors,
      ),
      400,
    );
  }

  const [{ data: existing }, { data: profile }] = await Promise.all([
    supabase
      .from("period_records")
      .select("id, start_date, end_date")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
  ]);

  if (!existing) {
    return jsonNoStore(createSafeApiError("NOT_FOUND", "Period record not found."), 404);
  }

  const today = todayInTimezone(profile?.timezone ?? "UTC");
  const nextStart = parsed.data.startDate ?? existing.start_date;
  const nextEnd =
    parsed.data.endDate === undefined ? existing.end_date : parsed.data.endDate;

  if (daysBetweenLocalDates(nextStart, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Confirmed period start dates cannot be in the future."),
      400,
    );
  }
  if (nextEnd && daysBetweenLocalDates(nextEnd, today) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "Confirmed period end dates cannot be in the future."),
      400,
    );
  }
  if (nextEnd && daysBetweenLocalDates(nextStart, nextEnd) < 0) {
    return jsonNoStore(
      createSafeApiError("BAD_REQUEST", "End date must be on or after start date."),
      400,
    );
  }

  const updatePayload: {
    start_date?: string;
    end_date?: string | null;
    private_notes?: string | null;
  } = {};
  if (parsed.data.startDate !== undefined) updatePayload.start_date = parsed.data.startDate;
  if (parsed.data.endDate !== undefined) updatePayload.end_date = parsed.data.endDate;
  if (parsed.data.privateNotes !== undefined) {
    updatePayload.private_notes = parsed.data.privateNotes;
  }

  const { data: updated, error } = await supabase
    .from("period_records")
    .update(updatePayload)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, start_date, end_date, private_notes, created_at, updated_at")
    .single();

  if (error) {
    if (error.code === "23P01") {
      return jsonNoStore(
        createSafeApiError("CONFLICT", "These dates overlap an existing period record."),
        409,
      );
    }
    if (error.code === "23505") {
      return jsonNoStore(
        createSafeApiError("CONFLICT", "Another ongoing period already exists."),
        409,
      );
    }
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to update period record."), 500);
  }

  const { prediction, sourceRevision } = await recomputeAndPersistPrediction(
    supabase,
    user.id,
    true,
  );

  return jsonNoStore({ period: updated, prediction, sourceRevision });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."), 503);
  }
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonNoStore(createSafeApiError("BAD_REQUEST", "Invalid period record ID."), 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonNoStore(createSafeApiError("UNAUTHORIZED", "Authentication required."), 401);
  }

  const { data: deleted, error } = await supabase
    .from("period_records")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, start_date, end_date, private_notes")
    .maybeSingle();

  if (error) {
    return jsonNoStore(createSafeApiError("INTERNAL_ERROR", "Unable to delete period record."), 500);
  }
  if (!deleted) {
    return jsonNoStore(createSafeApiError("NOT_FOUND", "Period record not found."), 404);
  }

  const { prediction, sourceRevision } = await recomputeAndPersistPrediction(
    supabase,
    user.id,
    true,
  );

  return jsonNoStore({ deleted, prediction, sourceRevision });
}
