import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TogetherHubClient } from "@/components/together/together-hub-client";

export const dynamic = "force-dynamic";

export default async function PartnerSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const params = await searchParams;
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

  return (
    <TogetherHubClient
      authenticated={authenticated}
      mode="partner"
      inviteTokenFromUrl={params.invite ?? null}
    />
  );
}
