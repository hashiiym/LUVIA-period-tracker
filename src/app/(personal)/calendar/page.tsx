import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  loadPersonalDashboardSnapshot,
  type PersonalDashboardSnapshot,
} from "@/features/periods/service";
import { computePrediction } from "@/lib/cycle-engine";
import { formatLocalDateParts } from "@/lib/cycle-engine/local-date";
import { CalendarClient } from "@/components/calendar/calendar-client";

export const dynamic = "force-dynamic";

export default async function PersonalCalendarPage() {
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
      <CalendarClient
        authenticated
        today={snapshot.today}
        periods={snapshot.periods.map((p) => ({
          id: p.id,
          start_date: p.start_date,
          end_date: p.end_date,
        }))}
        prediction={snapshot.prediction}
        weekStart={snapshot.preferences?.week_start ?? 1}
        showFertilityEstimates={snapshot.preferences?.show_fertility_estimates ?? false}
      />
    );
  }

  const today = formatLocalDateParts();
  const previewPrediction = computePrediction({ episodes: [], today });

  return (
    <CalendarClient
      authenticated={false}
      today={today}
      periods={[]}
      prediction={previewPrediction}
      weekStart={1}
      showFertilityEstimates={false}
    />
  );
}
