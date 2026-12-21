/**
 * SERVER-ONLY privileged Supabase client scaffold.
 * MUST NEVER be imported by any Client Component, UI page, or browser module.
 * Reserved strictly for narrowly scoped server operations (e.g. invite token
 * verification, transactional account deletion) in Phases 4–6.
 */

import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, getServerOnlySecret } from "@/config/env";
import type { Database } from "@/types/database";

export function createSupabaseServerAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: createSupabaseServerAdminClient cannot run in the browser.",
    );
  }
  const env = getPublicEnv();
  const serviceRoleKey = getServerOnlySecret("SUPABASE_SERVICE_ROLE_KEY");

  if (!env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL for server admin client.");
  }

  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
