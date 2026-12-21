"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Lock, Share2, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MoodArt, SymptomArt, FlowArt, HydrationArt } from "@/components/wellness/wellness-visuals";
import type { FlowIntensity, MoodOption, SymptomStatus } from "@/types/domain";
import { formatDisplayDate } from "@/lib/cycle-engine/local-date";

interface SymptomItem {
  id: string;
  code: string;
  name: string;
  category: string;
}

interface InitialLog {
  log_date: string;
  mood: MoodOption | null;
  mood_custom: string | null;
  flow: FlowIntensity | null;
  spotting: boolean;
  pain: number | null;
  energy: number | null;
  sleep_minutes: number | null;
  sleep_quality: number | null;
  water_ml: number | null;
  activity_minutes: number | null;
  notes: string | null;
  symptom_status: SymptomStatus;
  symptom_ids: string[];
}

const MOOD_OPTIONS: Array<{ value: MoodOption; label: string }> = [
  { value: "happy", label: "Happy" },
  { value: "calm", label: "Calm" },
  { value: "energetic", label: "Energetic" },
  { value: "emotional", label: "Emotional" },
  { value: "anxious", label: "Anxious" },
  { value: "irritable", label: "Irritable" },
  { value: "sad", label: "Sad" },
  { value: "low", label: "Low" },
  { value: "custom", label: "Other" },
];

const FLOW_OPTIONS: Array<{ value: FlowIntensity; label: string }> = [
  { value: "light", label: "Light" },
  { value: "medium", label: "Medium" },
  { value: "heavy", label: "Heavy" },
  { value: "very_heavy", label: "Very heavy" },
];

function formatSleepHours(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "";
  return String(Math.round((minutes / 60) * 100) / 100);
}

export function DailyLogClient({
  authenticated,
  today,
  initialLog,
  symptoms,
  canShareMood,
  canShareSymptoms,
}: {
  authenticated: boolean;
  today: string;
  initialLog: InitialLog | null;
  symptoms: SymptomItem[];
  canShareMood: boolean;
  canShareSymptoms: boolean;
}) {
  const router = useRouter();
  const [logDate, setLogDate] = useState(initialLog?.log_date ?? today);
  const [mood, setMood] = useState<MoodOption | null>(initialLog?.mood ?? null);
  const [moodCustom, setMoodCustom] = useState(initialLog?.mood_custom ?? "");
  const [flow, setFlow] = useState<FlowIntensity | null>(initialLog?.flow ?? null);
  const [spotting, setSpotting] = useState(initialLog?.spotting ?? false);
  const [pain, setPain] = useState(initialLog?.pain === null || initialLog?.pain === undefined ? "" : String(initialLog.pain));
  const [energy, setEnergy] = useState(initialLog?.energy === null || initialLog?.energy === undefined ? "" : String(initialLog.energy));
  const [sleepHours, setSleepHours] = useState(
    formatSleepHours(initialLog?.sleep_minutes),
  );
  const [waterMl, setWaterMl] = useState(initialLog?.water_ml == null ? "" : String(initialLog.water_ml));
  const [sleepQuality, setSleepQuality] = useState(initialLog?.sleep_quality == null ? "" : String(initialLog.sleep_quality));
  const [loadingDate, setLoadingDate] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activityMin, setActivityMin] = useState(
    initialLog?.activity_minutes == null ? "" : String(initialLog.activity_minutes),
  );
  const [notes, setNotes] = useState(initialLog?.notes ?? "");
  const [symptomStatus, setSymptomStatus] = useState<SymptomStatus>(
    initialLog?.symptom_status ?? "not_logged",
  );
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(
    initialLog?.symptom_ids ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
  } | null>(null);

  const selectedSymptomNames = useMemo(
    () =>
      selectedSymptoms
        .map((id) => symptoms.find((s) => s.id === id)?.name)
        .filter((n): n is string => Boolean(n)),
    [selectedSymptoms, symptoms],
  );

  async function selectLogDate(date: string) {
    if (!date || date > today || date === logDate || loadingDate || saving || sharing) return;
    if (dirty && !window.confirm("Switch dates and discard unsaved changes?")) return;
    if (!authenticated) { setLogDate(date); setDirty(false); return; }
    setLoadingDate(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/logs?date=${encodeURIComponent(date)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("load failed");
      const json = await response.json() as { logs: InitialLog[] };
      const entry = json.logs[0];
      setLogDate(date);
      setMood(entry?.mood ?? null);
      setMoodCustom(entry?.mood_custom ?? "");
      setFlow(entry?.flow ?? null);
      setSpotting(entry?.spotting ?? false);
      setPain(entry?.pain == null ? "" : String(entry.pain));
      setEnergy(entry?.energy == null ? "" : String(entry.energy));
      setSleepHours(formatSleepHours(entry?.sleep_minutes));
      setSleepQuality(entry?.sleep_quality == null ? "" : String(entry.sleep_quality));
      setWaterMl(entry?.water_ml == null ? "" : String(entry.water_ml));
      setActivityMin(entry?.activity_minutes == null ? "" : String(entry.activity_minutes));
      setNotes(entry?.notes ?? "");
      setSelectedSymptoms(entry?.symptom_ids ?? []);
      setSymptomStatus(entry?.symptom_status ?? "not_logged");
      setDirty(false);
    } catch {
      setFeedback({ tone: "warning", text: "Could not load that date. Your current entry is unchanged." });
    } finally { setLoadingDate(false); }
  }

  function toggleSymptom(id: string) {
    setSelectedSymptoms((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      setSymptomStatus(next.length > 0 ? "logged" : "not_logged");
      return next;
    });
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!authenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logDate,
          mood,
          moodCustom: mood === "custom" ? moodCustom.trim() || null : null,
          flow,
          spotting,
          pain: pain === "" ? null : Number(pain),
          energy: energy === "" ? null : Number(energy),
          sleepMinutes: sleepHours === "" ? null : Math.round(Number(sleepHours) * 60),
          sleepQuality: sleepQuality === "" ? null : Number(sleepQuality),
          waterMl: waterMl === "" ? null : Number(waterMl),
          activityMinutes: activityMin === "" ? null : Number(activityMin),
          notes: notes.trim() || null,
          symptomStatus: selectedSymptoms.length > 0 ? "logged" : symptomStatus,
          symptomIds: selectedSymptoms,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not save daily log." });
        return;
      }
      setFeedback({
        tone: "success",
        text: "Saved privately. Any earlier shared daily snapshot for this date was withdrawn until you explicitly re-share.",
      });
      setDirty(false);
      router.refresh();
    } catch {
      setFeedback({ tone: "warning", text: "Network error saving log." });
    } finally {
      setSaving(false);
    }
  }

  async function handleShare(category: "mood" | "symptoms") {
    if (!authenticated) return;
    setSharing(true);
    setFeedback(null);
    try {
      const payload =
        category === "mood"
          ? {
              localDate: logDate,
              category: "mood",
              mood: mood === "custom" ? moodCustom.trim() || "Other" : mood,
            }
          : {
              localDate: logDate,
              category: "symptoms",
              symptoms: selectedSymptomNames,
            };

      const response = await fetch("/api/together/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Unable to share entry." });
        return;
      }
      setFeedback({
        tone: "success",
        text:
          category === "mood"
            ? "Mood shared with permission until the end of your local day."
            : "Selected symptoms shared with permission (no notes or severity).",
      });
    } catch {
      setFeedback({ tone: "warning", text: "Network error sharing entry." });
    } finally {
      setSharing(false);
    }
  }

  async function handleDelete() {
    if (!authenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/logs?date=${encodeURIComponent(logDate)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setFeedback({ tone: "warning", text: "Unable to delete log." });
        return;
      }
      setMood(null);
      setMoodCustom("");
      setFlow(null);
      setSpotting(false);
      setPain("");
      setEnergy("");
      setSleepHours("");
      setSleepQuality("");
      setWaterMl("");
      setActivityMin("");
      setNotes("");
      setSelectedSymptoms([]);
      setSymptomStatus("not_logged");
      setDirty(false);
      setFeedback({ tone: "info", text: "Daily log deleted and any shared snapshot withdrawn." });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Daily log {!authenticated ? "· Synthetic preview" : ""}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Track how you feel</h1>
        </div>
        <Badge variant="outline">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Private by default
        </Badge>
      </div>

      {!authenticated ? (
        <Alert tone="info" title="Sign in to save daily logs">
          <Link href="/login" className="font-semibold text-deep-love underline">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/register" className="font-semibold text-deep-love underline">
            create an account
          </Link>{" "}
          to persist private daily wellness entries.
        </Alert>
      ) : null}

      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}

      <form onSubmit={handleSave}
        onChangeCapture={(event) => { if ((event.target as HTMLElement).id !== "log-date") setDirty(true); }}
        onClickCapture={(event) => { if ((event.target as HTMLElement).closest("button[aria-pressed], button[data-draft-change]")) setDirty(true); }}>
        <fieldset disabled={loadingDate || saving || sharing} className="min-w-0 space-y-4">
        <Card className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1.5 flex-1">
              <Label htmlFor="log-date">Local date</Label>
              <Input
                id="log-date"
                type="date"
                max={today}
                value={logDate}
                onChange={(e) => void selectLogDate(e.target.value)}
                required
              />
            </div>
            <p className="text-xs text-ink-muted" role="status">{loadingDate ? "Loading selected date…" : formatDisplayDate(logDate)}</p>
          </div>
        </Card>

        {/* Mood */}
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Mood (optional)</CardTitle>
              <CardDescription>Nothing is shared unless you explicitly tap Share.</CardDescription>
            </div>
            {authenticated && logDate === today && canShareMood && mood ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleShare("mood")}
                disabled={sharing}
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share mood
              </Button>
            ) : null}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMood(mood === opt.value ? null : opt.value)}
                aria-pressed={mood === opt.value}
                className={cn(
                  "luvia-choice",
                  mood === opt.value ? "luvia-choice-active" : "",
                )}
              >
                <MoodArt mood={opt.value} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
          {mood === "custom" ? (
            <Input
              placeholder="Describe how you feel (max 40 chars)"
              value={moodCustom}
              onChange={(e) => setMoodCustom(e.target.value)}
              maxLength={40}
            />
          ) : null}
        </Card>

        {/* Symptoms */}
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Symptoms (optional)</CardTitle>
              <CardDescription>Distinguishes &ldquo;none&rdquo; from not logged.</CardDescription>
            </div>
            {authenticated && logDate === today && canShareSymptoms && selectedSymptoms.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleShare("symptoms")}
                disabled={sharing}
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share selected
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedSymptoms([]);
                setSymptomStatus(symptomStatus === "none" ? "not_logged" : "none");
              }}
              aria-pressed={symptomStatus === "none"}
              className={cn(
                "col-span-full rounded-xl border px-3.5 py-2 text-sm font-semibold min-h-11 cursor-pointer",
                symptomStatus === "none"
                  ? "bg-wellness/60 text-ink border-wellness"
                  : "bg-surface text-ink-muted border-dashed border-border",
              )}
            >
              No symptoms today
            </button>
            {symptoms.map((sym) => {
              const active = selectedSymptoms.includes(sym.id);
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => toggleSymptom(sym.id)}
                  aria-pressed={active}
                  className={cn(
                    "luvia-choice relative",
                    active ? "luvia-choice-active" : "",
                  )}
                >
                  {active ? <Check className="absolute right-2 top-2 h-4 w-4 text-deep-love" aria-hidden="true" /> : null}
                  <SymptomArt code={sym.code} category={sym.category} />
                  <span>{sym.name}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Flow & Spotting (never shared in detail) */}
        <Card className="space-y-3">
          <CardTitle>Flow &amp; spotting (always private)</CardTitle>
          <CardDescription>
            Spotting is stored separately and does not automatically start a new cycle.
          </CardDescription>
          <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-2">
            {FLOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFlow(flow === opt.value ? null : opt.value)}
                aria-pressed={flow === opt.value}
                className={cn(
                  "luvia-choice",
                  flow === opt.value ? "luvia-choice-active" : "",
                )}
              >
                <FlowArt flow={opt.value} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer min-h-10">
            <input
              type="checkbox"
              checked={spotting}
              onChange={(e) => setSpotting(e.target.checked)}
              className="h-4 w-4 accent-[#850E35]"
            />
            <span>Spotting noted today</span>
          </label>
        </Card>

        {/* Optional wellness metrics */}
        <Card className="space-y-3">
          <CardTitle>Wellness metrics (optional &amp; private)</CardTitle>
          <HydrationArt amount={waterMl === "" ? null : Number(waterMl)} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick add water to daily log">
            {[150, 250, 500].map((ml) => (
              <Button key={ml} data-draft-change type="button" variant="secondary" size="sm" onClick={() => setWaterMl((v) => String(Math.min(10000, Math.max(0, Number(v) || 0) + ml)))}>+ {ml} ml</Button>
            ))}
          </div>
          <p className="text-xs text-ink-muted">Water changes are saved with your daily log.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="log-pain">Pain (0–10)</Label>
              <Input
                id="log-pain"
                type="number"
                min={0}
                max={10}
                value={pain}
                onChange={(e) => setPain(e.target.value)}
                placeholder="Not logged"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="log-energy">Energy (1–5)</Label>
              <Input
                id="log-energy"
                type="number"
                min={1}
                max={5}
                value={energy}
                onChange={(e) => setEnergy(e.target.value)}
                placeholder="Not logged"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="log-sleep">Sleep (hours)</Label>
              <Input
                id="log-sleep"
                type="number"
                min={0}
                max={24}
                step="any"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                placeholder="e.g. 7.5"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="log-sleep-quality">Sleep quality (1–5)</Label>
              <Input id="log-sleep-quality" type="number" min={1} max={5} value={sleepQuality} onChange={(e) => setSleepQuality(e.target.value)} placeholder="Not logged" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="log-water">Water (ml)</Label>
              <Input
                id="log-water"
                type="number"
                min={0}
                max={10000}
                step="1"
                value={waterMl}
                onChange={(e) => setWaterMl(e.target.value)}
                placeholder="e.g. 1800"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="log-activity">Gentle movement / activity (minutes)</Label>
              <Input
                id="log-activity"
                type="number"
                min={0}
                max={1440}
                value={activityMin}
                onChange={(e) => setActivityMin(e.target.value)}
                placeholder="e.g. 30"
              />
            </div>
          </div>
        </Card>

        {/* Private Journal Notes */}
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle>Private journal note</CardTitle>
            <Badge variant="outline">Never shared</Badge>
          </div>
          <textarea
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write anything just for yourself..."
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/80 focus-visible:outline-2 focus-visible:outline-deep-love"
          />
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          {authenticated ? (
            <>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save daily log"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => void handleDelete()}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete entry
              </Button>
            </>
          ) : (
            <Link href="/register" className={buttonVariants({ variant: "primary" })}>
              Create account to save logs
            </Link>
          )}
        </div>
        </fieldset>
      </form>
    </div>
  );
}
