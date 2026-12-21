import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/config/env";
import {
  isInvitePath,
  POST_AUTH_NEXT_COOKIE,
  sanitizeInternalNextPath,
} from "@/lib/security/redirects";

/**
 * Supabase Auth PKCE callback route for Google OAuth, email verification,
 * and password recovery.
 *
 * Security guarantees:
 * - Never logs OAuth codes, tokens, or provider error descriptions.
 * - Rejects open redirects via strict internal-path allowlist.
 * - Preserves onboarding state for existing users (never repeats onboarding).
 * - Never auto-grants adult eligibility or partner-sharing consent.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const providerError = searchParams.get("error");

  const rawCookieNext = request.cookies.get(POST_AUTH_NEXT_COOKIE)?.value;
  const decodedCookieNext = rawCookieNext ? decodeURIComponent(rawCookieNext) : null;
  const rawQueryNext = searchParams.get("next");

  const safeNext =
    sanitizeInternalNextPath(rawQueryNext) ?? sanitizeInternalNextPath(decodedCookieNext);

  function redirectAndClearCookie(pathname: string, keepCookie = false) {
    const response = NextResponse.redirect(`${origin}${pathname}`);
    if (!keepCookie) {
      response.cookies.set(POST_AUTH_NEXT_COOKIE, "", {
        path: "/",
        maxAge: 0,
        sameSite: "lax",
      });
    }
    return response;
  }

  // Handle user-cancelled or misconfigured OAuth provider gracefully.
  if (providerError) {
    if (providerError === "access_denied") {
      return redirectAndClearCookie("/login?error=oauth_cancelled");
    }
    return redirectAndClearCookie("/login?error=auth_callback_failed");
  }

  if (!isSupabaseConfigured() || !code) {
    return redirectAndClearCookie("/login?error=auth_callback_failed");
  }

  const supabase = await createSupabaseServerClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return redirectAndClearCookie("/login?error=auth_callback_failed");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirectAndClearCookie("/login?error=auth_callback_failed");
  }

  // Password recovery always proceeds directly to /reset-password.
  if (safeNext === "/reset-password") {
    return redirectAndClearCookie("/reset-password");
  }

  // Check existing profile to preserve role & avoid repeating onboarding.
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.onboarding_completed) {
    // Preserve an invitation path through onboarding via cookie (never auto-approved).
    return redirectAndClearCookie("/onboarding", isInvitePath(safeNext));
  }

  // Existing onboarded user: honor explicit safe invite/destination if provided.
  if (safeNext && safeNext !== "/onboarding") {
    return redirectAndClearCookie(safeNext);
  }

  // Determine existing mode cleanly without trusting client role labels.
  const [{ data: prefs }, { data: partnerConn }] = await Promise.all([
    supabase
      .from("cycle_preferences")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("couple_connections")
      .select("id")
      .eq("partner_id", user.id)
      .in("status", ["awaiting_owner_approval", "active", "paused"])
      .limit(1)
      .maybeSingle(),
  ]);

  if (!prefs && partnerConn) {
    return redirectAndClearCookie("/partner/today");
  }

  return redirectAndClearCookie("/today");
}
