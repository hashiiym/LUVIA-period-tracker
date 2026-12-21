"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Lock, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { BRAND } from "@/config/brand";
import type { PartnerSummaryDTO } from "@/types/domain";
import { CARE_REQUEST_LABELS, getSuggestedMessages } from "@/lib/together/suggestions";
import { formatShortDate } from "@/lib/cycle-engine/local-date";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { registerCacheClearListener } from "@/lib/security/headers";
import { PhaseBadge } from "@/components/cycle/cycle-ring";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { QuoteCard } from "@/components/wellness/cards";
import { CareArt } from "@/components/wellness/wellness-visuals";
import {
  SYNTHETIC_PARTNER_PREVIEW,
  SYNTHETIC_SUPPORT_SUGGESTIONS,
} from "@/lib/fixtures/synthetic-preview";

export function PartnerDashboardClient({ authenticated }: { authenticated: boolean }) {
  const [summary, setSummary] = useState<PartnerSummaryDTO | null>(
    authenticated ? null : SYNTHETIC_PARTNER_PREVIEW,
  );
  const [status, setStatus] = useState<"loading" | "not_connected" | "paused" | "active">(
    authenticated ? "loading" : "active",
  );
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    if (!authenticated) return;
    try {
      const res = await fetch("/api/together/summary", { cache: "no-store" });
      if (!res.ok) {
        setSummary(null);
        setStatus("not_connected");
        return;
      }
      const json = await res.json();
      setSummary(json.summary ?? null);
      setStatus(json.status ?? "not_connected");
      setLastRefreshed(new Date().toISOString());
    } catch {
      // Fail closed — never display stale health summaries offline.
      setSummary(null);
    }
  }, [authenticated]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchSummary();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchSummary]);

  // Purge partner summary state immediately whenever cache-clear fires (mode switch/logout/revoke).
  useEffect(() => {
    return registerCacheClearListener(() => {
      setSummary(null);
      setStatus("not_connected");
    });
  }, []);

  // Connection-scoped Realtime listener with 250ms debounce + visibility-aware fallback (30s)
  const connId = summary?.connectionId ?? null;
  useEffect(() => {
    if (!authenticated || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void fetchSummary(), 250);
    };

    let channel = supabase
      .channel(`partner-summary-sync-${connId ?? "unlinked"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "couple_connections" },
        schedule,
      );

    if (connId && connId !== "synthetic-connection-preview") {
      channel = channel
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "sharing_permissions",
            filter: `connection_id=eq.${connId}`,
          },
          schedule,
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "care_requests",
            filter: `connection_id=eq.${connId}`,
          },
          schedule,
        );
    }

    channel.subscribe();

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchSummary();
    }, 30_000);

    return () => {
      clearInterval(interval);
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [authenticated, connId, fetchSummary]);

  if (authenticated && status === "loading") {
    return (
      <Card>
        <p className="text-sm text-ink-muted">Loading permitted partner summary…</p>
      </Card>
    );
  }

  if (authenticated && status === "not_connected") {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            {BRAND.togetherName}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Partner dashboard</h1>
        </div>

        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="Not connected yet"
          description="Generate a temporary connection code to share with your partner, or enter a code they shared with you. No health information is accessed until they explicitly approve."
          action={
            <Link
              href="/partner/settings"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Generate Connection Code
            </Link>
          }
        />

        <QuoteCard
          title="Support anytime"
          body={SYNTHETIC_SUPPORT_SUGGESTIONS[1].message}
        />
      </div>
    );
  }

  if (authenticated && status === "paused") {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            {BRAND.togetherName}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">
            {summary?.connectedNickname ?? "Partner"}
          </h1>
        </div>
        <Card className="space-y-3">
          <Badge variant="outline">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Sharing paused
          </Badge>
          <CardDescription>
            Shared cycle updates are currently paused. General support remains available anytime.
          </CardDescription>
        </Card>
        <QuoteCard title="Gentle care" body={SYNTHETIC_SUPPORT_SUGGESTIONS[1].message} />
      </div>
    );
  }

  if (!summary) return null;

  const suggestions = authenticated
    ? getSuggestedMessages({
        careSelections: summary.careRequest?.selections ?? null,
        sharedMood: summary.moodToday?.mood ?? null,
        permittedPhase: summary.currentPhase?.phase ?? null,
      })
    : [...SYNTHETIC_SUPPORT_SUGGESTIONS];

  const topSuggestion = suggestions[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            {BRAND.togetherName} {!authenticated ? "· Synthetic preview" : ""}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1 truncate">
            Supporting {summary.connectedNickname}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="wellness">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {BRAND.sharedBadgeLabel}
          </Badge>
          {authenticated ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void fetchSummary()}
              aria-label="Refresh summary"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {/* Approved summary grid */}
      <Card className="luvia-hero-gradient border-rose-bloom/35 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
            Current approved summary
          </p>
          <span className="text-[0.7rem] font-semibold text-deep-love">
            {BRAND.sharedBadgeLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">Generic phase</p>
            {summary.currentPhase ? (
              <PhaseBadge
                phase={summary.currentPhase.phase}
                isEstimate={summary.currentPhase.isEstimate}
              />
            ) : (
              <p className="text-sm font-medium text-ink-muted">Not shared</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">Cycle day</p>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {summary.cycleDay ? `Day ${summary.cycleDay.day}` : "Not shared"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2"><CareArt category="cycle" /><p className="text-xs font-medium text-ink-muted">Upcoming period</p></div>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {summary.upcomingPeriod
                ? `${formatShortDate(summary.upcomingPeriod.earliestDate)} – ${formatShortDate(summary.upcomingPeriod.latestDate)}`
                : "Not shared"}
            </p>
            {summary.upcomingPeriod?.approximateDaysUntil !== null &&
            summary.upcomingPeriod?.approximateDaysUntil !== undefined ? (
              <p className="text-[0.7rem] text-ink-muted tabular-nums">
                Est. ~{summary.upcomingPeriod.approximateDaysUntil} days away
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">Period status</p>
            <p className="text-sm font-semibold text-ink">
              {summary.currentPeriod
                ? summary.currentPeriod.ongoing
                  ? "Ongoing period"
                  : "Not currently bleeding"
                : "Not shared"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2"><CareArt category="mood" /><p className="text-xs font-medium text-ink-muted">Mood today</p></div>
            <p className="text-sm font-semibold text-ink capitalize">
              {summary.moodToday ? summary.moodToday.mood : "No current update"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">Selected symptoms</p>
            <p className="text-sm font-semibold text-ink">
              {summary.selectedSymptoms
                ? summary.selectedSymptoms.symptoms.join(", ")
                : "Not shared"}
            </p>
          </div>
        </div>

        <p className="text-xs text-ink-muted">
          No fertility windows, ovulation dates, pain scores, flow details, or private notes are
          ever included in partner views.
          {lastRefreshed ? ` · Updated ${new Date(lastRefreshed).toLocaleTimeString()}` : ""}
        </p>
      </Card>

      {/* Current care request */}
      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="inline-flex items-center gap-2">
            <Heart className="h-4 w-4 text-deep-love" aria-hidden="true" />
            Care request
          </CardTitle>
          <Badge variant="outline">{BRAND.sharedBadgeLabel}</Badge>
        </div>
        {summary.careRequest ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {summary.careRequest.selections.map((sel) => (
                <Badge key={sel} variant="default">
                  {CARE_REQUEST_LABELS[sel]}
                </Badge>
              ))}
            </div>
            {summary.careRequest.sharedText ? (
              <p className="text-sm text-ink-muted">&ldquo;{summary.careRequest.sharedText}&rdquo;</p>
            ) : null}
          </div>
        ) : (
          <CardDescription>No current update.</CardDescription>
        )}
      </Card>

      {topSuggestion ? (
        <QuoteCard
          title={`Support idea · ${topSuggestion.context}`}
          body={"body" in topSuggestion ? topSuggestion.body : topSuggestion.message}
        />
      ) : null}

      <div className="flex flex-wrap gap-2.5">
        <Link href="/partner/love" className={buttonVariants({ variant: "primary", size: "sm" })}>
          <Heart className="h-4 w-4" aria-hidden="true" />
          Send a Love Note
        </Link>
        <Link href="/partner/cycle" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          View permitted calendar
        </Link>
      </div>
    </div>
  );
}
