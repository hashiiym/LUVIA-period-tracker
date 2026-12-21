import { AppShell } from "@/components/layout/app-shell";
import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function PersonalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let isAuthenticated = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }
  }

  return (
    <AppShell mode="personal" isAuthenticated={isAuthenticated}>
      {children}
    </AppShell>
  );
}
