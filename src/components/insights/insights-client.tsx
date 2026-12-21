"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import type { InsightsRange, InsightsReport } from "@/lib/analytics";
import { formatShortDate } from "@/lib/cycle-engine/local-date";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { cn } from "@/lib/utils";

const RANGES: Array<{ value: InsightsRange; label: string }> = [
  { value: "30d", label: "30 days" },
  { value: "3m", label: "3 months" },
  { value: "6m", label: "6 months" },
  { value: "12m", label: "12 months" },
  { value: "all", label: "All time" },
];

export function InsightsClient({ authenticated }: { authenticated: boolean }) {
  const [range, setRange] = useState<InsightsRange>("all");
  const [report, setReport] = useState<InsightsReport | null>(null);
  const [loading, setLoading] = useState(authenticated);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = useCallback(
    async (selectedRange: InsightsRange) => {
      if (!authenticated) return;
      try {
        const res = await fetch(`/api/insights?range=${selectedRange}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          setError("Unable to load insights right now.");
          return;
        }
        const json = await res.json();
        setReport(json.report ?? null);
        setError(null);
      } catch {
        setError("Network issue loading insights.");
      } finally {
        setLoading(false);
      }
    },
    [authenticated],
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void loadInsights(range);
    }, 0);
    return () => clearTimeout(id);
  }, [range, loadInsights]);

  if (!authenticated) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Insights · Preview
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">History &amp; patterns</h1>
        </div>
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="Sign in to view your insights"
          description="Average cycle length, bleeding duration, variability, symptom frequencies, and trends compute strictly from your confirmed records."
          action={
            <Link href="/login" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Sign in
            </Link>
          }
        />
        <MedicalDisclaimer />
      </div>
    );
  }

  const maxCycleLen = Math.max(
    ...(report?.cycleHistory.map((c) => c.cycleLengthDays ?? 0) ?? [0]),
    35,
  );
  const maxDuration = Math.max(
    ...(report?.cycleHistory.map((c) => c.periodDurationDays ?? 0) ?? [0]),
    7,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Insights
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">History &amp; patterns</h1>
        </div>
        <Badge variant="outline">Descriptive only</Badge>
      </div>

      {/* Time-range filter */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Time range">
        {RANGES.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setRange(opt.value)}
            aria-pressed={range === opt.value}
            className={cn(
              "rounded-full border px-3.5 py-2 text-xs font-semibold min-h-10 cursor-pointer transition-colors",
              range === opt.value
                ? "bg-deep-love text-surface border-deep-love"
                : "bg-surface text-ink border-border hover:bg-soft-embrace/25",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error ? <Alert tone="warning">{error}</Alert> : null}

      {loading && !report ? (
        <Card>
          <p className="text-sm text-ink-muted">Computing insights from your records…</p>
        </Card>
      ) : report && report.periodCount === 0 && report.loggedDayCount === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="No recorded data in this range"
          description="Record period dates or daily check-ins to see honest, descriptive patterns. Luvia never fabricates historical stats."
          action={
            <Link href="/today" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Go to Today
            </Link>
          }
        />
      ) : report ? (
        <>
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-ink-muted">Avg. cycle length</p>
              <p className="font-serif text-2xl text-ink mt-1 tabular-nums">
                {report.averageCycleLength !== null ? `${report.averageCycleLength}d` : "—"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-muted">Avg. bleeding</p>
              <p className="font-serif text-2xl text-ink mt-1 tabular-nums">
                {report.averagePeriodDuration !== null ? `${report.averagePeriodDuration}d` : "—"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-muted">Shortest / longest</p>
              <p className="font-serif text-xl text-ink mt-1 tabular-nums">
                {report.shortestCycle !== null && report.longestCycle !== null
                  ? `${report.shortestCycle}–${report.longestCycle}d`
                  : "—"}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-muted">Variability (SD)</p>
              <p className="font-serif text-2xl text-ink mt-1 tabular-nums">
                {report.cycleVariabilityDays !== null ? `±${report.cycleVariabilityDays}d` : "—"}
              </p>
            </Card>
          </div>

          {/* Cycle & Duration Bars */}
          <Card className="space-y-4">
            <div>
              <CardTitle>Cycle history &amp; durations</CardTitle>
              <CardDescription>
                {report.completedCycleCount} completed cycle interval
                {report.completedCycleCount === 1 ? "" : "s"} across {report.periodCount} recorded
                period{report.periodCount === 1 ? "" : "s"}.
              </CardDescription>
            </div>
            {report.cycleHistory.length === 0 ? (
              <p className="text-sm text-ink-muted">No period episodes in this range.</p>
            ) : (
              <ul className="space-y-3" aria-label="Cycle length and bleeding duration bars">
                {report.cycleHistory.slice(0, 12).map((item) => (
                  <li key={item.startDate} className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink tabular-nums">
                        {formatShortDate(item.startDate)}
                        {item.endDate ? ` – ${formatShortDate(item.endDate)}` : " (Ongoing)"}
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        {item.cycleLengthDays ? `${item.cycleLengthDays}d cycle` : "Current"}
                        {item.periodDurationDays ? ` · ${item.periodDurationDays}d flow` : ""}
                      </span>
                    </div>
                    {item.cycleLengthDays ? (
                      <div className="h-2.5 w-full rounded-full bg-warm-care overflow-hidden">
                        <div
                          className="h-full rounded-full bg-rose-bloom"
                          style={{
                            width: `${Math.min(100, Math.round((item.cycleLengthDays / maxCycleLen) * 100))}%`,
                          }}
                        />
                      </div>
                    ) : null}
                    {item.periodDurationDays ? (
                      <div className="h-2 w-full rounded-full bg-warm-care overflow-hidden">
                        <div
                          className="h-full rounded-full bg-deep-love"
                          style={{
                            width: `${Math.min(100, Math.round((item.periodDurationDays / maxDuration) * 100))}%`,
                          }}
                        />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Symptom & Mood Frequencies */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <CardTitle>Symptom frequency</CardTitle>
              <CardDescription>
                Calculated across {report.symptomLoggedDayCount} day
                {report.symptomLoggedDayCount === 1 ? "" : "s"} where symptoms were explicitly
                logged. Missing days are never counted as symptom-free.
              </CardDescription>
              {report.symptomFrequencies.length === 0 ? (
                <p className="text-sm text-ink-muted">No symptoms logged in this range.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {report.symptomFrequencies.slice(0, 8).map((item) => (
                    <li key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{item.label}</span>
                        <span className="text-ink-muted tabular-nums">
                          {item.count}× ({item.percentageOfLoggedDays}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-warm-care overflow-hidden">
                        <div
                          className="h-full rounded-full bg-deep-love"
                          style={{ width: `${item.percentageOfLoggedDays}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="space-y-3">
              <CardTitle>Mood distribution</CardTitle>
              <CardDescription>
                Across logged mood entries only ({report.loggedDayCount} total daily log
                {report.loggedDayCount === 1 ? "" : "s"}).
              </CardDescription>
              {report.moodFrequencies.length === 0 ? (
                <p className="text-sm text-ink-muted">No moods logged in this range.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {report.moodFrequencies.slice(0, 8).map((item) => (
                    <li key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink capitalize">{item.label}</span>
                        <span className="text-ink-muted tabular-nums">
                          {item.count}× ({item.percentageOfLoggedDays}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-warm-care overflow-hidden">
                        <div
                          className="h-full rounded-full bg-luteal"
                          style={{ width: `${item.percentageOfLoggedDays}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Wellness Trends */}
          <Card className="space-y-3">
            <CardTitle>Wellness trends (averages)</CardTitle>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl border border-border bg-warm-care/70 p-3.5">
                <p className="text-xs text-ink-muted">Pain (0–10)</p>
                <p className="font-bold text-ink tabular-nums mt-0.5">
                  {report.painTrend.average !== null ? `${report.painTrend.average} / 10` : "No data"}
                </p>
                <p className="text-[0.7rem] text-ink-muted tabular-nums">
                  {report.painTrend.loggedDays} logged day{report.painTrend.loggedDays === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-warm-care/70 p-3.5">
                <p className="text-xs text-ink-muted">Energy (1–5)</p>
                <p className="font-bold text-ink tabular-nums mt-0.5">
                  {report.energyTrend.average !== null ? `${report.energyTrend.average} / 5` : "No data"}
                </p>
                <p className="text-[0.7rem] text-ink-muted tabular-nums">
                  {report.energyTrend.loggedDays} logged day{report.energyTrend.loggedDays === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-warm-care/70 p-3.5">
                <p className="text-xs text-ink-muted">Sleep duration</p>
                <p className="font-bold text-ink tabular-nums mt-0.5">
                  {report.sleepHoursTrend.average !== null ? `${report.sleepHoursTrend.average} hrs` : "No data"}
                </p>
                <p className="text-[0.7rem] text-ink-muted tabular-nums">
                  {report.sleepHoursTrend.loggedDays} logged day{report.sleepHoursTrend.loggedDays === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </Card>

          <Alert tone="info" title="About these summaries">
            Phase and symptom associations are strictly descriptive—never causal or diagnostic.
          </Alert>
        </>
      ) : null}

      <MedicalDisclaimer />
    </div>
  );
}
