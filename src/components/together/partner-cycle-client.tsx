"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar } from "lucide-react";
import { BRAND } from "@/config/brand";
import type { PartnerSummaryDTO } from "@/types/domain";
import { formatShortDate } from "@/lib/cycle-engine/local-date";
import { PhaseLegend } from "@/components/calendar/phase-legend";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export function PartnerCycleClient({ authenticated }: { authenticated: boolean }) {
  const [summary, setSummary] = useState<PartnerSummaryDTO | null>(null);
  const [loading, setLoading] = useState(authenticated);

  useEffect(() => {
    if (!authenticated) return;
    fetch("/api/together/summary", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setSummary(json?.summary ?? null))
      .finally(() => setLoading(false));
  }, [authenticated]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Partner cycle summary
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Permitted calendar</h1>
        </div>
        <Badge variant="outline">{BRAND.sharedBadgeLabel}</Badge>
      </div>

      {loading ? (
        <Card>
          <p className="text-sm text-ink-muted">Loading permitted calendar summary…</p>
        </Card>
      ) : summary?.calendarSummary || summary?.periodHistory ? (
        <div className="space-y-4">
          {summary.calendarSummary ? (
            <Card className="space-y-3">
              <CardTitle>Approved period ranges</CardTitle>
              {summary.calendarSummary.estimatedWindow ? (
                <p className="text-sm text-deep-love font-semibold tabular-nums">
                  Next estimated window:{" "}
                  {formatShortDate(summary.calendarSummary.estimatedWindow.earliestDate)} –{" "}
                  {formatShortDate(summary.calendarSummary.estimatedWindow.latestDate)}
                </p>
              ) : null}
              {summary.calendarSummary.recentRanges.length === 0 ? (
                <CardDescription>No recorded dates shared yet.</CardDescription>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {summary.calendarSummary.recentRanges.map((r, i) => (
                    <li key={`${r.startDate}-${i}`} className="py-2 tabular-nums">
                      {formatShortDate(r.startDate)} –{" "}
                      {r.endDate ? formatShortDate(r.endDate) : "Ongoing"}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {summary.periodHistory ? (
            <Card className="space-y-2">
              <CardTitle>Shared cycle summary</CardTitle>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-xl border border-border bg-warm-care p-3">
                  <p className="text-xs text-ink-muted">Completed cycles</p>
                  <p className="font-bold text-ink tabular-nums">
                    {summary.periodHistory.completedCycles}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-warm-care p-3">
                  <p className="text-xs text-ink-muted">Avg. cycle length</p>
                  <p className="font-bold text-ink tabular-nums">
                    {summary.periodHistory.averageCycleLength
                      ? `${summary.periodHistory.averageCycleLength} days`
                      : "Insufficient data"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-warm-care p-3">
                  <p className="text-xs text-ink-muted">Avg. duration</p>
                  <p className="font-bold text-ink tabular-nums">
                    {summary.periodHistory.averagePeriodDuration
                      ? `${summary.periodHistory.averagePeriodDuration} days`
                      : "Insufficient data"}
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
          title="No approved dates shared"
          description="The partner calendar shows only explicitly approved period dates or estimated ranges—never detailed personal logs, hidden event counts, or fertility estimates."
          action={
            <Link
              href="/partner/settings"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Manage connection
            </Link>
          }
        />
      )}

      <Card>
        <CardTitle className="mb-1">Partner-safe legend</CardTitle>
        <CardDescription className="mb-4">
          Ovulation and fertile-window markers are permanently excluded from partner views.
        </CardDescription>
        <PhaseLegend includeOvulation={false} />
      </Card>
    </div>
  );
}
