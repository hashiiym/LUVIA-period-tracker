import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InsightsClient } from "@/components/insights/insights-client";

export const dynamic = "force-dynamic";

export default async function PersonalInsightsPage() {
  let authenticated = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      authenticated = Boolean(user);
    } catch {
      authenticated = false;
    }
  }

  return <InsightsClient authenticated={authenticated} />;
}
