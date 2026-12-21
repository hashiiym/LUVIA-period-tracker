import Link from "next/link";
import {
  ArrowRight,
  CalendarHeart,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { MedicalDisclaimer, QuoteCard } from "@/components/wellness/cards";
import { SYNTHETIC_QUOTES } from "@/lib/fixtures/synthetic-preview";

const PILLARS = [
  {
    icon: CalendarHeart,
    title: "Track",
    description:
      "Record periods, symptoms, moods, and daily experiences using calm, local-date tracking.",
  },
  {
    icon: Sparkles,
    title: "Understand",
    description:
      "Explore personal history and clearly labelled estimates — never fabricated medical claims.",
  },
  {
    icon: HeartHandshake,
    title: "Care",
    description:
      "Receive gentle, non-judgmental messages and reviewed educational wellness guidance.",
  },
  {
    icon: Users,
    title: "Connect",
    description:
      "Optionally invite a chosen adult partner with Luvia Together to share only what you choose.",
  },
  {
    icon: ShieldCheck,
    title: "Protect",
    description:
      "All sharing permissions start off. Private notes and fertility windows never share with partners.",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-svh bg-warm-care text-ink flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-warm-care/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <LuviaWordmark href="/" showTagline />
          <nav aria-label="Landing actions" className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "px-3",
              })}
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className={buttonVariants({
                variant: "primary",
                size: "sm",
                className: "px-3.5",
              })}
            >
              Start
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 pt-8 pb-10 sm:px-6 sm:pt-14 sm:pb-16">
          <div className="luvia-burgundy-gradient rounded-3xl p-6 sm:p-10 md:p-12 text-surface shadow-sm">
            <Badge
              variant="outline"
              className="mb-5 border-soft-embrace/45 bg-surface/10 text-surface"
            >
              <Lock className="h-3.5 w-3.5 text-soft-embrace" aria-hidden="true" />
              Privacy-first · Phase 0 Preview
            </Badge>

            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl leading-[1.08] tracking-tight max-w-2xl">
              Love in every phase.
            </h1>

            <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-soft-embrace/95">
              {BRAND.personalSubtitle} With optional{" "}
              <strong className="font-semibold text-surface">{BRAND.togetherName}</strong>,
              chosen adult partners receive only the summaries you explicitly approve.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row gap-3">
              <Link
                href="/today"
                className={buttonVariants({
                  variant: "secondary",
                  size: "lg",
                  className: "bg-surface text-deep-love border-surface hover:bg-warm-care",
                })}
              >
                Explore personal preview
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/partner/today"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className:
                    "border-soft-embrace/60 text-surface hover:bg-surface/10",
                })}
              >
                Explore partner preview
              </Link>
            </div>

            <p className="mt-4 text-xs text-soft-embrace/85">
              Phase 0 foundation uses synthetic preview fixtures only. Solo tracking always works
              without a partner connection.
            </p>
          </div>
        </section>

        {/* Pillars */}
        <section
          aria-labelledby="pillars-heading"
          className="mx-auto max-w-5xl px-4 py-8 sm:px-6"
        >
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-deep-love mb-1">
              Five pillars
            </p>
            <h2 id="pillars-heading" className="font-serif text-3xl text-ink">
              Calm, private, and built around consent.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PILLARS.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="flex flex-col gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft-embrace/55 text-deep-love">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle className="mb-1">{title}</CardTitle>
                  <CardDescription>{description}</CardDescription>
                </div>
              </Card>
            ))}

            <Card className="luvia-hero-gradient border-rose-bloom/30 flex flex-col justify-between gap-3">
              <div>
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-deep-love mb-1">
                  Luvia Together
                </p>
                <CardTitle className="mb-1">Optional support, zero surveillance</CardTitle>
                <CardDescription className="text-ink/80">
                  Every scope defaults off. Disconnect, pause, or block instantly without partner
                  approval.
                </CardDescription>
              </div>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-deep-love hover:underline min-h-11"
              >
                Preview onboarding flow
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Card>
          </div>
        </section>

        {/* Quote & Medical Disclaimer */}
        <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-5">
          <QuoteCard title="Daily care tone" body={SYNTHETIC_QUOTES[0].body} />
          <MedicalDisclaimer />
        </section>
      </main>

      <footer className="border-t border-border bg-surface/80 mt-8">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span className="font-serif text-lg text-deep-love leading-none">luvia.</span>
            <span>{BRAND.tagline}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="font-semibold text-deep-love hover:underline">
              Privacy &amp; Safety
            </Link>
            <p>Adults 18+ prototype · Synthetic data only</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
