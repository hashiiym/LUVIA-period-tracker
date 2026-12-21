/**
 * Stateless DB-backed rate limiter for Vercel serverless routes.
 * Uses `public.rate_limit_events` under owner-only RLS.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Bucket = "invite_accept" | "invite_create" | "love_note";

const LIMITS: Record<Bucket, { maxAttempts: number; windowMinutes: number }> = {
  invite_accept: { maxAttempts: 8, windowMinutes: 15 },
  invite_create: { maxAttempts: 10, windowMinutes: 60 },
  love_note: { maxAttempts: 30, windowMinutes: 5 },
};

export async function checkAndRecordRateLimit(
  supabase: SupabaseClient<Database>,
  userId: string,
  bucket: Bucket,
): Promise<{ allowed: boolean; retryAfterMinutes: number }> {
  const { maxAttempts, windowMinutes } = LIMITS[bucket];
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();

  const { count } = await supabase
    .from("rate_limit_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("bucket", bucket)
    .gte("created_at", since);

  if ((count ?? 0) >= maxAttempts) {
    return { allowed: false, retryAfterMinutes: windowMinutes };
  }

  await supabase.from("rate_limit_events").insert({ user_id: userId, bucket });
  return { allowed: true, retryAfterMinutes: 0 };
}
