import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function PersonalSettingsPage() {
  let initial: {
    nickname: string;
    predictionMode: "active" | "paused";
    showFertility: boolean;
    weekStart: 0 | 1;
    usualCycleLength: number | null;
    usualPeriodDuration: number | null;
  } | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const [{ data: profile }, { data: prefs }] = await Promise.all([
          supabase.from("profiles").select("nickname").eq("id", user.id).maybeSingle(),
          supabase.from("cycle_preferences").select("*").eq("user_id", user.id).maybeSingle(),
        ]);
        initial = {
          nickname: profile?.nickname ?? "",
          predictionMode: prefs?.prediction_mode ?? "active",
          showFertility: prefs?.show_fertility_estimates ?? false,
          weekStart: prefs?.week_start ?? 1,
          usualCycleLength: prefs?.usual_cycle_length ?? null,
          usualPeriodDuration: prefs?.usual_period_duration ?? null,
        };
      }
    } catch {
      initial = null;
    }
  }

  return (
    <SettingsClient
      authenticated={Boolean(initial)}
      initialNickname={initial?.nickname ?? ""}
      initialPredictionMode={initial?.predictionMode ?? "active"}
      initialShowFertility={initial?.showFertility ?? false}
      initialWeekStart={initial?.weekStart ?? 1}
      initialUsualCycleLength={initial?.usualCycleLength ?? null}
      initialUsualPeriodDuration={initial?.usualPeriodDuration ?? null}
    />
  );
}
