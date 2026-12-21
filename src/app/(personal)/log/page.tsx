import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatLocalDateParts, todayInTimezone } from "@/lib/cycle-engine/local-date";
import { DailyLogClient } from "@/components/wellness/daily-log-client";

export const dynamic = "force-dynamic";

export default async function PersonalLogPage() {
  const fallbackSymptoms = [
    { id: "synth-1", code: "cramps", name: "Cramps", category: "pain" },
    { id: "synth-2", code: "headache", name: "Headache", category: "pain" },
    { id: "synth-3", code: "bloating", name: "Bloating", category: "digestive" },
    { id: "synth-4", code: "fatigue", name: "Fatigue", category: "energy" },
  ];

  if (!isSupabaseConfigured()) {
    return (
      <DailyLogClient
        authenticated={false}
        today={formatLocalDateParts()}
        initialLog={null}
        symptoms={fallbackSymptoms}
        canShareMood={false}
        canShareSymptoms={false}
      />
    );
  }

  let data: {
    today: string;
    initialLog: Parameters<typeof DailyLogClient>[0]["initialLog"];
    symptoms: Parameters<typeof DailyLogClient>[0]["symptoms"];
    canShareMood: boolean;
    canShareSymptoms: boolean;
  } | null = null;

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [{ data: profile }, { data: catalog }, { data: conn }] = await Promise.all([
        supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
        supabase
          .from("symptom_catalog")
          .select("id, code, name, category")
          .eq("active", true)
          .order("name", { ascending: true }),
        supabase
          .from("couple_connections")
          .select("id, status")
          .eq("owner_id", user.id)
          .eq("status", "active")
          .maybeSingle(),
      ]);

      const today = todayInTimezone(profile?.timezone ?? "UTC");
      const { data: todayLog } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("user_id", user.id)
        .eq("log_date", today)
        .maybeSingle();

      const { data: attached } = todayLog
        ? await supabase
            .from("daily_log_symptoms")
            .select("symptom_id")
            .eq("daily_log_id", todayLog.id)
        : { data: [] };

      let canShareMood = false;
      let canShareSymptoms = false;
      if (conn) {
        const { data: perms } = await supabase
          .from("sharing_permissions")
          .select("scope, enabled")
          .eq("connection_id", conn.id);
        canShareMood = Boolean(perms?.find((p) => p.scope === "mood_today" && p.enabled));
        canShareSymptoms = Boolean(
          perms?.find((p) => p.scope === "selected_symptoms" && p.enabled),
        );
      }

      data = {
        today,
        initialLog: todayLog
          ? {
              ...todayLog,
              symptom_ids: (attached ?? []).map((a) => a.symptom_id),
            }
          : null,
        symptoms: catalog && catalog.length > 0 ? catalog : fallbackSymptoms,
        canShareMood,
        canShareSymptoms,
      };
    }
  } catch {
    data = null;
  }

  if (data) {
    return (
      <DailyLogClient
        authenticated
        today={data.today}
        initialLog={data.initialLog}
        symptoms={data.symptoms}
        canShareMood={data.canShareMood}
        canShareSymptoms={data.canShareSymptoms}
      />
    );
  }

  return (
    <DailyLogClient
      authenticated={false}
      today={formatLocalDateParts()}
      initialLog={null}
      symptoms={fallbackSymptoms}
      canShareMood={false}
      canShareSymptoms={false}
    />
  );
}
