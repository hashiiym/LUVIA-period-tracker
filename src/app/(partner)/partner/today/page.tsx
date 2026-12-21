import { Heart, ShieldCheck } from "lucide-react";
import { BRAND } from "@/config/brand";
import { PhaseBadge } from "@/components/cycle/cycle-ring";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { QuoteCard } from "@/components/wellness/cards";
import {
  SYNTHETIC_PARTNER_PREVIEW,
  SYNTHETIC_SUPPORT_SUGGESTIONS,
} from "@/lib/fixtures/synthetic-preview";

export default function PartnerTodayPage() {
  const summary = SYNTHETIC_PARTNER_PREVIEW;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            {BRAND.togetherName} · Synthetic preview
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1 truncate">
            Supporting {summary.connectedNickname}
          </h1>
        </div>
        <Badge variant="wellness" className="shrink-0">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {BRAND.sharedBadgeLabel}
        </Badge>
      </div>

      {/* Approved summary card */}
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

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1">
            <p className="text-xs font-medium text-ink-muted">Upcoming period</p>
            <p className="text-sm font-semibold text-ink-muted">
              {summary.upcomingPeriod
                ? `${summary.upcomingPeriod.earliestDate} – ${summary.upcomingPeriod.latestDate}`
                : "Not shared"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1">
            <p className="text-xs font-medium text-ink-muted">Mood today</p>
            <p className="text-sm font-semibold text-ink-muted">
              {summary.moodToday ? summary.moodToday.mood : "No current update"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface/90 p-3.5 space-y-1">
            <p className="text-xs font-medium text-ink-muted">Selected symptoms</p>
            <p className="text-sm font-semibold text-ink-muted">
              {summary.selectedSymptoms
                ? summary.selectedSymptoms.symptoms.join(", ")
                : "Not shared"}
            </p>
          </div>
        </div>

        <p className="text-xs text-ink-muted">
          No fertility windows, ovulation dates, pain scores, flow details, or private notes are
          ever included in partner views.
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
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">Quality time</p>
            {summary.careRequest.sharedText ? (
              <p className="text-sm text-ink-muted">{summary.careRequest.sharedText}</p>
            ) : null}
          </div>
        ) : (
          <CardDescription>No current update.</CardDescription>
        )}
      </Card>

      {/* Supportive suggestion */}
      <QuoteCard
        title={`Support idea · ${SYNTHETIC_SUPPORT_SUGGESTIONS[0].context}`}
        body={SYNTHETIC_SUPPORT_SUGGESTIONS[0].message}
      />
    </div>
  );
}
