import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { recomputeAndPersistPrediction } from "@/features/periods/service";
import { NO_STORE_HEADERS } from "@/lib/security/headers";
import { createSafeApiError } from "@/lib/validation/schemas";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      createSafeApiError("INTERNAL_ERROR", "Supabase is not configured."),
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      createSafeApiError("UNAUTHORIZED", "Authentication required."),
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const result = await recomputeAndPersistPrediction(supabase, user.id, false);
  return NextResponse.json(result, { headers: NO_STORE_HEADERS });
}
