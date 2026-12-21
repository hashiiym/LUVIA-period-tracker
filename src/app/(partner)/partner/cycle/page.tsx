import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PartnerCycleClient } from "@/components/together/partner-cycle-client";

export const dynamic = "force-dynamic";

export default async function PartnerCyclePage() {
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

  return <PartnerCycleClient authenticated={authenticated} />;
}
