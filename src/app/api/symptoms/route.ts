import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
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

  const { data: symptoms } = await supabase
    .from("symptom_catalog")
    .select("id, code, name, category, icon")
    .eq("active", true)
    .order("name", { ascending: true });

  return NextResponse.json({ symptoms: symptoms ?? [] }, { headers: NO_STORE_HEADERS });
}
