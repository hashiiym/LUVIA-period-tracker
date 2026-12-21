import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LoveNotesClient } from "@/components/together/love-notes-client";

export const dynamic = "force-dynamic";

export default async function PartnerLovePage() {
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

  return <LoveNotesClient authenticated={authenticated} />;
}
