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
    periodReminder: boolean;
    checkinReminder: boolean;
    partnerReminder: boolean;
    quietStart: string;
    quietEnd: string;
  } | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const [{ data: profile }, { data: prefs }, { data: reminders }] = await Promise.all([
          supabase.from("profiles").select("nickname").eq("id", user.id).maybeSingle(),
          supabase.from("cycle_preferences").select("*").eq("user_id", user.id).maybeSingle(),
          supabase
            .from("reminder_preferences")
            .select("type, enabled, quiet_start, quiet_end")
            .eq("user_id", user.id),
        ]);

        const byType = new Map((reminders ?? []).map((r) => [r.type, r]));
        const anyWithQuiet = (reminders ?? []).find((r) => r.quiet_start && r.quiet_end);

        initial = {
          nickname: profile?.nickname ?? "",
          predictionMode: prefs?.prediction_mode ?? "active",
          showFertility: prefs?.show_fertility_estimates ?? false,
          weekStart: prefs?.week_start ?? 1,
          usualCycleLength: prefs?.usual_cycle_length ?? null,
          usualPeriodDuration: prefs?.usual_period_duration ?? null,
          periodReminder: Boolean(byType.get("period_estimate")?.enabled),
          checkinReminder: Boolean(byType.get("daily_checkin")?.enabled),
          partnerReminder: Boolean(byType.get("partner_checkin")?.enabled),
          quietStart: anyWithQuiet?.quiet_start?.slice(0, 5) ?? "22:00",
          quietEnd: anyWithQuiet?.quiet_end?.slice(0, 5) ?? "08:00",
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
      initialPeriodReminder={initial?.periodReminder ?? false}
      initialCheckinReminder={initial?.checkinReminder ?? false}
      initialPartnerReminder={initial?.partnerReminder ?? false}
      initialQuietStart={initial?.quietStart ?? "22:00"}
      initialQuietEnd={initial?.quietEnd ?? "08:00"}
    />
  );
}
