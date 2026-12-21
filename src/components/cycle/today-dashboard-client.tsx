"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  Check,
  HeartHandshake,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import type { PredictionResult } from "@/lib/cycle-engine";
import { formatDisplayDate, formatShortDate } from "@/lib/cycle-engine/local-date";
import { CycleRing, PhaseBadge } from "@/components/cycle/cycle-ring";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer, QuoteCard } from "@/components/wellness/cards";
import { SYNTHETIC_QUOTES } from "@/lib/fixtures/synthetic-preview";
import { MoodArt, PhaseArt } from "@/components/wellness/wellness-visuals";

interface PeriodRow {
  id: string;
  start_date: string;
  end_date: string | null;
}

export function TodayDashboardClient({
  authenticated,
  nickname,
  today,
  prediction,
  periods,
  predictionMode,
}: {
  authenticated: boolean;
  nickname: string;
  today: string;
  prediction: PredictionResult;
  periods: PeriodRow[];
  predictionMode: "active" | "paused";
}) {
  const router = useRouter();
  const [showLogForm, setShowLogForm] = useState(false);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
  } | null>(null);
  const [deletedBackup, setDeletedBackup] = useState<PeriodRow | null>(null);

  const ongoing = periods.find((p) => p.end_date === null) ?? null;

  async function handleCreatePeriod(event: React.FormEvent) {
    event.preventDefault();
    if (!authenticated) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate: endDate || null,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not save period." });
        return;
      }
      setShowLogForm(false);
      setEndDate("");
      setFeedback({ tone: "success", text: "Period saved and estimates updated." });
      router.refresh();
    } catch {
      setFeedback({ tone: "warning", text: "Network error saving period." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEndOngoing() {
    if (!authenticated || !ongoing) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/periods/${ongoing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endDate: today }),
      });
      const json = await response.json();
      if (!response.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not end period." });
        return;
      }
      setFeedback({ tone: "success", text: `Ongoing period marked ended on ${formatShortDate(today)}.` });
      router.refresh();
    } catch {
      setFeedback({ tone: "warning", text: "Network error updating period." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePause() {
    if (!authenticated) return;
    setSubmitting(true);
    setFeedback(null);
    const nextMode = predictionMode === "paused" ? "active" : "paused";
    try {
      const response = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ predictionMode: nextMode }),
      });
      if (!response.ok) {
        setFeedback({ tone: "warning", text: "Could not update forecast preference." });
        return;
      }
      setFeedback({
        tone: "success",
        text: nextMode === "paused" ? "Forecasts paused." : "Forecasts resumed.",
      });
      router.refresh();
    } catch {
      setFeedback({ tone: "warning", text: "Network error updating preference." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndoDelete() {
    if (!authenticated || !deletedBackup) return;
    setSubmitting(true);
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
      setSubmitting(false);
    }
  }

  let headline = "Learning your rhythm";
  let subLabel = "No estimate yet";

  if (prediction.availabilityStatus === "paused") {
    headline = "Forecasts paused";
    subLabel = "Paused";
  } else if (prediction.availabilityStatus === "ongoing") {
    headline = "Period in progress";
    subLabel = "Ongoing";
  } else if (prediction.availabilityStatus === "overdue" && prediction.expectedStartDate) {
    headline = "Estimated window passed";
    subLabel = "Overdue";
  } else if (prediction.availabilityStatus === "due_window" && prediction.earliestStartDate && prediction.latestStartDate) {
    headline = `Expected ${formatShortDate(prediction.earliestStartDate)} – ${formatShortDate(prediction.latestStartDate)}`;
    subLabel = "Est. window";
  } else if (prediction.expectedStartDate) {
    headline = `Next est. ${formatShortDate(prediction.expectedStartDate)}`;
    subLabel =
      prediction.daysUntilExpectedStart !== null && prediction.daysUntilExpectedStart >= 0
        ? `~${prediction.daysUntilExpectedStart}d away`
        : "Estimated";
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            {formatDisplayDate(today)}
            {!authenticated ? " · Synthetic preview" : ""}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1 truncate">
            Hello, {nickname}
          </h1>
        </div>
        <Badge variant={authenticated ? "wellness" : "preview"} className="shrink-0">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Private
        </Badge>
      </div>

      {!authenticated ? (
        <Alert tone="info" title="Exploring synthetic preview">
          <Link href="/register" className="font-semibold text-deep-love underline">
            Create a free account
          </Link>{" "}
          or{" "}
          <Link href="/login" className="font-semibold text-deep-love underline">
            sign in
          </Link>{" "}
          to save your real cycle history privately.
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

      {prediction.flaggedGaps.length > 0 ? (
        <Alert tone="warning" title="Unusual interval flagged for review">
          {prediction.flaggedGaps.length} interval
          {prediction.flaggedGaps.length > 1 ? "s were" : " was"} outside 15–60 days. Your history
          was kept intact and uncertainty was widened rather than hiding outliers.
        </Alert>
      ) : null}

      {/* Hero Cycle Summary Card */}
      <Card className="luvia-hero-gradient border-rose-bloom/35 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <CycleRing
            cycleDay={prediction.cycleDay}
            estimatedLength={prediction.estimatedCycleLength}
            statusLabel={headline}
            subLabel={subLabel}
          />
          <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
            <PhaseBadge
              phase={prediction.estimatedPhase}
              isEstimate={prediction.phaseIsEstimate}
            />
            <h2 className="font-serif text-2xl text-ink leading-snug">{headline}</h2>
            {prediction.earliestStartDate && prediction.latestStartDate && prediction.availabilityStatus !== "paused" ? (
              <p className="tabular-nums text-xs font-semibold text-deep-love">
                Heuristic window: {formatShortDate(prediction.earliestStartDate)} –{" "}
                {formatShortDate(prediction.latestStartDate)} (±{prediction.uncertaintyMarginDays}d)
              </p>
            ) : null}
            <p className="text-sm text-ink/80 leading-relaxed">{prediction.explanation}</p>

            <div className="pt-1 flex flex-wrap justify-center sm:justify-start gap-2.5">
              {authenticated ? (
                ongoing ? (
                  <Button
                    size="sm"
                    onClick={() => void handleEndOngoing()}
                    disabled={submitting}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    End period today
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => setShowLogForm((v) => !v)}
                    disabled={submitting}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Log period
                  </Button>
                )
              ) : (
                <Link
                  href="/register"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Sign up to log
                </Link>
              )}

              <Link
                href="/calendar"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Open calendar
              </Link>

              {authenticated ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleTogglePause()}
                  disabled={submitting}
                >
                  {predictionMode === "paused" ? (
                    <>
                      <PlayCircle className="h-4 w-4" aria-hidden="true" />
                      Resume
                    </>
                  ) : (
                    <>
                      <PauseCircle className="h-4 w-4" aria-hidden="true" />
                      Pause
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </Card>

      {/* Quick Period Logging Form */}
      {authenticated && showLogForm ? (
        <Card className="space-y-4">
          <CardTitle>Log period episode</CardTitle>
          <CardDescription>
            Local calendar dates, inclusive. Leave end date blank if bleeding is ongoing.
          </CardDescription>
          <form onSubmit={handleCreatePeriod} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="today-start-date">Start date</Label>
                <Input
                  id="today-start-date"
                  type="date"
                  max={today}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="today-end-date">End date (optional)</Label>
                <Input
                  id="today-end-date"
                  type="date"
                  min={startDate}
                  max={today}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Saving..." : "Save period"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowLogForm(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <PhaseArt phase={prediction.estimatedPhase} isEstimate={prediction.phaseIsEstimate} />

      {/* Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <div aria-hidden="true" className="mb-3 flex flex-wrap gap-1.5">
            {(["happy", "calm", "anxious", "sad"] as const).map((m) => <MoodArt key={m} mood={m} />)}
          </div>
          <CardTitle className="mb-1">Daily check-in</CardTitle>
          <CardDescription className="mb-3">
            Record today&apos;s mood, symptoms, flow, sleep, hydration, and private notes. Nothing
            is shared automatically.
          </CardDescription>
          <Link href="/log" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            Open log
          </Link>
        </Card>

        <Card>
          <span aria-hidden="true" className="luvia-art-disc mb-3 text-3xl">💌</span>
          <CardTitle className="mb-1">Optional Luvia Together</CardTitle>
          <CardDescription className="mb-3">
            Solo tracking works completely on its own. Share only if and when you choose.
          </CardDescription>
          <Link href="/together" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Users className="h-4 w-4" aria-hidden="true" />
            Manage Together
          </Link>
        </Card>
      </div>

      <QuoteCard title={SYNTHETIC_QUOTES[0].title} body={SYNTHETIC_QUOTES[0].body} />

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
        <span className="inline-flex items-center gap-2 text-ink-muted min-w-0">
          <HeartHandshake className="h-4 w-4 shrink-0 text-deep-love" aria-hidden="true" />
          <span className="truncate">Need gentle guidance?</span>
        </span>
        <Link
          href="/care"
          className="text-xs font-semibold text-deep-love hover:underline shrink-0 min-h-8 inline-flex items-center"
        >
          Visit Care
        </Link>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
