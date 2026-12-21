import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PartnerCareClient } from "@/components/together/partner-care-client";

export const dynamic = "force-dynamic";

export default async function PartnerCarePage() {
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

  return <PartnerCareClient authenticated={authenticated} />;
}
