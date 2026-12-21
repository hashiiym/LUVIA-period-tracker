"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flower2,
  MoonStar,
  Sparkles,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  classifyCalendarDay,
  type CalendarDayCategory,
  type PredictionResult,
} from "@/lib/cycle-engine";
import {
  daysBetweenLocalDates,
  formatDisplayDate,
  formatShortDate,
} from "@/lib/cycle-engine/local-date";
import { PhaseLegend } from "@/components/calendar/phase-legend";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { cn } from "@/lib/utils";

interface PeriodRow {
  id: string;
  start_date: string;
  end_date: string | null;
}

const WEEKDAYS_MON = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_SUN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const CATEGORY_CELL_CLASS: Record<CalendarDayCategory, string> = {
  recorded_menstruation: "bg-deep-love text-surface border-deep-love font-bold",
  estimated_menstruation:
    "bg-surface text-ink border-2 border-dashed border-rose-bloom luvia-pattern-estimated font-semibold",
  estimated_ovulation: "bg-ovulation/45 text-ink border-ovulation font-semibold",
  fertile_window: "bg-ovulation/20 text-ink border-ovulation/50",
  estimated_follicular: "bg-soft-embrace/60 text-ink border-rose-bloom/30",
  estimated_luteal: "bg-luteal/35 text-ink border-luteal/60",
  none: "bg-surface text-ink border-border/70 hover:bg-soft-embrace/20",
};

const CATEGORY_LABEL: Record<CalendarDayCategory, string> = {
  recorded_menstruation: "Recorded menstruation",
  estimated_menstruation: "Estimated menstruation window",
  estimated_ovulation: "Estimated ovulation (personal approx.)",
  fertile_window: "Estimated fertile window (personal approx.)",
  estimated_follicular: "Estimated follicular phase",
  estimated_luteal: "Estimated luteal phase",
  none: "No recorded or estimated event",
};

function toYearMonth(isoDate: string): { year: number; month: number } {
  const [y, m] = isoDate.split("-").map(Number);
  return { year: y ?? 2026, month: (m ?? 1) - 1 };
}

function buildMonthGrid(year: number, month: number, weekStart: 0 | 1): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const rawDow = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = weekStart === 1 ? (rawDow + 6) % 7 : rawDow;
  const cells: (string | null)[] = Array.from({ length: leadingBlanks }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    cells.push(`${year}-${mm}-${dd}`);
  }
  return cells;
}

export function CalendarClient({
  authenticated,
  today,
  periods,
  prediction,
  weekStart = 1,
  showFertilityEstimates = false,
}: {
  authenticated: boolean;
  today: string;
  periods: PeriodRow[];
  prediction: PredictionResult;
  weekStart?: 0 | 1;
  showFertilityEstimates?: boolean;
}) {
  const router = useRouter();
  const initial = toYearMonth(today);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [formStart, setFormStart] = useState(today);
  const [formEnd, setFormEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
  } | null>(null);
  const [deletedBackup, setDeletedBackup] = useState<PeriodRow | null>(null);

  const episodes = useMemo(
    () => periods.map((p) => ({ id: p.id, startDate: p.start_date, endDate: p.end_date })),
    [periods],
  );

  const grid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, weekStart),
    [viewYear, viewMonth, weekStart],
  );

  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)));

  const selectedCategory = classifyCalendarDay(
    selectedDate,
    episodes,
    prediction,
    showFertilityEstimates,
  );

  const selectedEpisode =
    periods.find(
      (p) =>
        selectedDate <= today && daysBetweenLocalDates(p.start_date, selectedDate) >= 0 &&
        (p.end_date === null || daysBetweenLocalDates(selectedDate, p.end_date) >= 0),
    ) ?? null;

  function stepMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  function jumpToday() {
    const t = toYearMonth(today);
    setViewYear(t.year);
    setViewMonth(t.month);
    setSelectedDate(today);
    setFormStart(today);
  }

  async function handleSaveEpisode(event: React.FormEvent) {
    event.preventDefault();
    if (!authenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: formStart, endDate: formEnd || null }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not save period." });
        return;
      }
      setFormEnd("");
      setFeedback({ tone: "success", text: "Period record added and predictions refreshed." });
      router.refresh();
    } catch {
      setFeedback({ tone: "warning", text: "Network issue saving period." });
    } finally {
      setSaving(false);
    }
  }

  async function handleEndEpisode(ep: PeriodRow) {
    if (!authenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const targetEnd = daysBetweenLocalDates(ep.start_date, selectedDate) >= 0 ? selectedDate : today;
      const response = await fetch(`/api/periods/${ep.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endDate: targetEnd }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not update period." });
        return;
      }
      setFeedback({ tone: "success", text: `Episode ended on ${formatShortDate(targetEnd)}.` });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEpisode(ep: PeriodRow) {
    if (!authenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/periods/${ep.id}`, { method: "DELETE" });
      if (!response.ok) {
        setFeedback({ tone: "warning", text: "Could not delete period record." });
        return;
      }
      setDeletedBackup(ep);
      setFeedback({ tone: "info", text: "Period record deleted. You can undo below." });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleUndoDelete() {
    if (!authenticated || !deletedBackup) return;
    setSaving(true);
    try {
      const response = await fetch("/api/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: deletedBackup.start_date,
          endDate: deletedBackup.end_date,
        }),
      });
      if (response.ok) {
        setDeletedBackup(null);
        setFeedback({ tone: "success", text: "Period record restored." });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleFertility() {
    if (!authenticated) return;
    setSaving(true);
    try {
      await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showFertilityEstimates: !showFertilityEstimates }),
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const weekdays = weekStart === 1 ? WEEKDAYS_MON : WEEKDAYS_SUN;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Calendar {!authenticated ? "· Synthetic preview" : ""}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Your cycle calendar</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={jumpToday}>
          Today
        </Button>
      </div>

      {!authenticated ? (
        <Alert tone="info" title="Preview mode">
          <Link href="/register" className="font-semibold text-deep-love underline">
            Create an account
          </Link>{" "}
          to record and edit your real period history.
        </Alert>
      ) : null}

      {feedback ? (
        <Alert tone={feedback.tone}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{feedback.text}</span>
            {deletedBackup ? (
              <Button variant="secondary" size="sm" onClick={() => void handleUndoDelete()}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Undo
              </Button>
            ) : null}
          </div>
        </Alert>
      ) : null}

      {/* Month grid */}
      <Card className="p-2.5 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => stepMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <h2 className="font-serif text-xl sm:text-2xl text-ink text-center">
            {monthLabel}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => stepMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1.5" role="row">
          {weekdays.map((day) => (
            <div
              key={day}
              className="text-center text-[0.7rem] font-semibold uppercase tracking-wide text-ink-muted py-1"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthLabel}>
          {grid.map((iso, idx) => {
            if (!iso) {
              return <div key={`blank-${idx}`} className="min-h-10 sm:min-h-11" aria-hidden="true" />;
            }
            const dayNum = Number(iso.slice(8, 10));
            const cat = classifyCalendarDay(iso, episodes, prediction, showFertilityEstimates);
            const isToday = iso === today;
            const isSelected = iso === selectedDate;
            const symbol =
              cat === "recorded_menstruation"
                ? "R"
                : cat === "estimated_menstruation"
                  ? "E"
                  : cat === "estimated_ovulation"
                    ? "O"
                    : "";

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  setSelectedDate(iso);
                  if (daysBetweenLocalDates(iso, today) >= 0) {
                    setFormStart(iso);
                    setFormEnd("");
                  }
                }}
                aria-label={`${formatDisplayDate(iso)}: ${CATEGORY_LABEL[cat]}${isToday ? ", today" : ""}`}
                aria-pressed={isSelected}
                className={cn(
                  "relative flex flex-col items-center justify-center min-h-11 rounded-lg border text-sm tabular-nums transition-colors cursor-pointer",
                  CATEGORY_CELL_CLASS[cat],
                  isToday ? "ring-2 ring-ink ring-offset-1" : "",
                  isSelected && !isToday ? "ring-2 ring-deep-love ring-offset-1" : "",
                )}
              >
                <span className="leading-none">{dayNum}</span>
                {symbol ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "text-[0.55rem] font-bold leading-none mt-0.5",
                      cat === "recorded_menstruation" ? "text-soft-embrace" : "text-ink-muted",
                    )}
                  >
                    {cat === "estimated_ovulation" ? <Sparkles className="h-3 w-3" /> : <Droplet className="h-3 w-3" fill={cat === "recorded_menstruation" ? "currentColor" : "none"} />}
                    <span className="sr-only">{symbol}</span>
                  </span>
                ) : cat === "estimated_follicular" ? <Flower2 className="mt-0.5 h-3 w-3 text-deep-love" aria-hidden="true" /> : cat === "estimated_luteal" ? <MoonStar className="mt-0.5 h-3 w-3 text-[#655081]" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-[0.7rem] text-ink-muted text-center">
          MVP displays only the next estimated cycle. Months beyond that window show recorded
          history without multi-cycle projections.
        </p>
      </Card>

      {/* Selected Day Panel */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Selected day
            </p>
            <CardTitle className="mt-0.5">{formatDisplayDate(selectedDate)}</CardTitle>
          </div>
          <Badge variant={selectedCategory === "recorded_menstruation" ? "burgundy" : "outline"}>
            {CATEGORY_LABEL[selectedCategory]}
          </Badge>
        </div>

        {selectedEpisode ? (
          <div className="rounded-xl border border-border bg-warm-care/60 p-3.5 space-y-3 text-sm">
            <p className="font-medium text-ink">
              Period episode: <span className="tabular-nums">{formatShortDate(selectedEpisode.start_date)}</span>{" "}
              –{" "}
              <span className="tabular-nums">
                {selectedEpisode.end_date
                  ? formatShortDate(selectedEpisode.end_date)
                  : "Ongoing"}
              </span>
            </p>
            {authenticated ? (
              <div className="flex flex-wrap gap-2">
                {selectedEpisode.end_date === null ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleEndEpisode(selectedEpisode)}
                    disabled={saving}
                  >
                    End on selected date
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => void handleDeleteEpisode(selectedEpisode)}
                  disabled={saving}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            ) : null}
          </div>
        ) : selectedDate > today ? (
          <CardDescription>Future dates are estimates only. Confirmed period records can be added on or before today.</CardDescription>
        ) : authenticated ? (
          <form onSubmit={handleSaveEpisode} className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cal-start">Start date</Label>
                <Input
                  id="cal-start"
                  type="date"
                  max={today}
                  value={formStart}
                  onChange={(e) => setFormStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cal-end">End date (optional)</Label>
                <Input
                  id="cal-end"
                  type="date"
                  min={formStart}
                  max={today}
                  value={formEnd}
                  onChange={(e) => setFormEnd(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" size="sm" disabled={saving}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {saving ? "Saving..." : "Add period record"}
            </Button>
          </form>
        ) : (
          <Link href="/register" className={buttonVariants({ variant: "primary", size: "sm" })}>
            Sign up to record dates
          </Link>
        )}
      </Card>

      {/* Personal-only optional fertile window toggle */}
      {authenticated ? (
        <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle>Personal educational fertile window</CardTitle>
            <CardDescription>
              Off by default. Personal-only approximation (never shared with partners). Safe days
              are never marked.
            </CardDescription>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleToggleFertility()}
            disabled={saving}
          >
            {showFertilityEstimates ? "Hide estimate" : "Show estimate"}
          </Button>
        </Card>
      ) : null}

      <Card>
        <CardTitle className="mb-1">Accessible phase legend</CardTitle>
        <CardDescription className="mb-4">
          Confirmed dates and estimated phases are always distinguished by pattern, symbol, text,
          and colour. Safe days are never marked.
        </CardDescription>
        <PhaseLegend includeOvulation={showFertilityEstimates || !authenticated} />
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
