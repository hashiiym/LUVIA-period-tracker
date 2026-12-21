import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PartnerDashboardClient } from "@/components/together/partner-dashboard-client";

export const dynamic = "force-dynamic";

export default async function PartnerTodayPage() {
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

  return <PartnerDashboardClient authenticated={authenticated} />;
}
