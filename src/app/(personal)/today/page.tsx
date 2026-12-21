import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  loadPersonalDashboardSnapshot,
  type PersonalDashboardSnapshot,
} from "@/features/periods/service";
import { computePrediction } from "@/lib/cycle-engine";
import { formatLocalDateParts } from "@/lib/cycle-engine/local-date";
import { SYNTHETIC_PERSONAL_PREVIEW } from "@/lib/fixtures/synthetic-preview";
import { TodayDashboardClient } from "@/components/cycle/today-dashboard-client";

export const dynamic = "force-dynamic";

export default async function PersonalTodayPage() {
  let snapshot: PersonalDashboardSnapshot | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        snapshot = await loadPersonalDashboardSnapshot(supabase, user.id);
      }
    } catch {
      snapshot = null;
    }
  }

  if (snapshot) {
    return (
      <TodayDashboardClient
        authenticated
        nickname={snapshot.profile?.nickname || "there"}
        today={snapshot.today}
        prediction={snapshot.prediction}
        periods={snapshot.periods.map((p) => ({
          id: p.id,
          start_date: p.start_date,
          end_date: p.end_date,
        }))}
        predictionMode={snapshot.preferences?.prediction_mode ?? "active"}
      />
    );
  }

  const today = formatLocalDateParts();
  const previewPrediction = computePrediction({ episodes: [], today });

  return (
    <TodayDashboardClient
      authenticated={false}
      nickname={SYNTHETIC_PERSONAL_PREVIEW.nickname}
      today={today}
      prediction={previewPrediction}
      periods={[]}
      predictionMode="active"
    />
  );
}
