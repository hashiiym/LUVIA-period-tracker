/**
 * Middleware helper for refreshing Supabase Auth sessions
 * and enforcing `no-store` cache headers on private/partner/api routes.
 * Fails gracefully when Supabase env vars are not yet configured (Phase 0 preview).
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv, isSupabaseConfigured } from "@/config/env";
import { applyNoStoreHeaders, isPrivateRoute } from "@/lib/security/headers";
import type { Database } from "@/types/database";

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  if (isPrivateRoute(request.nextUrl.pathname)) {
    applyNoStoreHeaders(response.headers);
  }

  if (!isSupabaseConfigured()) {
    return response;
  }

  // Skip remote auth verification when no Supabase session cookie is present
  // (avoids ~150-400ms latency on public landing & /api/health checks).
  // Protected API routes and pages still verify sessions independently.
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
  if (!hasAuthCookie) {
    return response;
  }

  const env = getPublicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Refreshes expired session tokens cleanly without trusting client claims.
  await supabase.auth.getUser();

  return response;
}
