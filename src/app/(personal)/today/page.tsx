import Link from "next/link";
import { CalendarPlus, HeartHandshake, Lock, Plus, Users } from "lucide-react";
import { CycleRing, PhaseBadge } from "@/components/cycle/cycle-ring";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { MedicalDisclaimer, QuoteCard } from "@/components/wellness/cards";
import { SYNTHETIC_PERSONAL_PREVIEW } from "@/lib/fixtures/synthetic-preview";

export default function PersonalTodayPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Today · Synthetic preview
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1 truncate">
            Hello, {SYNTHETIC_PERSONAL_PREVIEW.nickname}
          </h1>
        </div>
        <Badge variant="preview" className="shrink-0">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Private
        </Badge>
      </div>

      {/* Hero Cycle Summary Card — Learning state (no fabricated 28-day estimate) */}
      <Card className="luvia-hero-gradient border-rose-bloom/35 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <CycleRing
            cycleDay={SYNTHETIC_PERSONAL_PREVIEW.cycleDay}
            estimatedLength={null}
            statusLabel={SYNTHETIC_PERSONAL_PREVIEW.statusLabel}
            subLabel="No estimate yet"
          />
          <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
            <PhaseBadge phase="unknown" isEstimate={false} />
            <h2 className="font-serif text-2xl text-ink leading-snug">
              {SYNTHETIC_PERSONAL_PREVIEW.statusLabel}
            </h2>
            <p className="text-sm text-ink/80 leading-relaxed">
              {SYNTHETIC_PERSONAL_PREVIEW.estimateSummary} Luvia never fabricates a 28-day cycle
              when history is missing.
            </p>
            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <Link
                href="/log"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Log period (Phase 1)
              </Link>
              <Link
                href="/calendar"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Open calendar
              </Link>
            </div>
          </div>
        </div>
      </Card>

      {/* Quick mood & symptom shortcuts preview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardTitle className="mb-1">Mood check-in</CardTitle>
          <CardDescription className="mb-3">
            Optional daily mood tracking lands in Phase 2. Nothing is shared automatically.
          </CardDescription>
          <div className="flex flex-wrap gap-2">
            {SYNTHETIC_PERSONAL_PREVIEW.quickMoods.map((mood) => (
              <span
                key={mood}
                className="inline-flex items-center rounded-full border border-border bg-warm-care px-3 py-1.5 text-xs font-medium text-ink"
              >
                {mood}
              </span>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle className="mb-1">Optional Luvia Together</CardTitle>
          <CardDescription className="mb-3">
            Solo tracking works completely on its own. Share only if and when you choose.
          </CardDescription>
          <Link
            href="/together"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Manage Together preview
          </Link>
        </Card>
      </div>

      {/* Daily quote */}
      <QuoteCard
        title={SYNTHETIC_PERSONAL_PREVIEW.quote.title}
        body={SYNTHETIC_PERSONAL_PREVIEW.quote.body}
      />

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
