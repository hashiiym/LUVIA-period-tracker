import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import { NO_STORE_HEADERS } from "@/lib/security/headers";

/**
 * Resolves the safe post-login redirect path for email/password sign-ins
 * based on server-verified onboarding status and existing role records.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ redirectTo: "/today" }, { headers: NO_STORE_HEADERS });
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ redirectTo: "/login" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.onboarding_completed) {
    return NextResponse.json({ redirectTo: "/onboarding" }, { headers: NO_STORE_HEADERS });
  }

  const [{ data: prefs }, { data: partnerConn }] = await Promise.all([
    supabase.from("cycle_preferences").select("user_id").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("couple_connections")
      .select("id")
      .eq("partner_id", user.id)
      .in("status", ["awaiting_owner_approval", "active", "paused"])
      .limit(1)
      .maybeSingle(),
  ]);

  const redirectTo = !prefs && partnerConn ? "/partner/today" : "/today";
  return NextResponse.json({ redirectTo }, { headers: NO_STORE_HEADERS });
}
