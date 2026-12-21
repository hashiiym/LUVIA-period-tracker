"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { PreviewBanner } from "@/components/layout/app-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";

type StepId = 0 | 1 | 2 | 3 | 4;

const STEP_LABELS = [
  "Welcome",
  "Eligibility",
  "Profile",
  "Cycle (optional)",
  "Ready",
] as const;

/**
 * Phase 0 interactive onboarding scaffold (FR-02).
 * Demonstrates step-by-step skippable UX & "I don't know" options.
 * Does NOT persist any inputs to storage or Supabase.
 */
export default function OnboardingScaffoldPage() {
  const [step, setStep] = useState<StepId>(0);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [roleChoice, setRoleChoice] = useState<"personal" | "partner">("personal");

  const canProceedFromEligibility = adultConfirmed && privacyConfirmed;

  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <PreviewBanner />

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-lg px-4 py-8 sm:py-12 flex flex-col"
      >
        <div className="flex items-center justify-between gap-3 mb-6">
          <LuviaWordmark href="/" />
          <Badge variant="preview">
            Step {step + 1} of {STEP_LABELS.length}
          </Badge>
        </div>

        {/* Accessible progress indicator */}
        <ol
          aria-label="Onboarding progress"
          className="grid grid-cols-5 gap-1.5 mb-6"
        >
          {STEP_LABELS.map((label, idx) => (
            <li key={label} className="space-y-1">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? "bg-deep-love" : "bg-border"
                }`}
              />
              <span className="sr-only">
                {label} {idx <= step ? "(completed or current)" : "(upcoming)"}
              </span>
            </li>
          ))}
        </ol>

        <Card className="p-6 space-y-5 flex-1 flex flex-col justify-between">
          {step === 0 ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl text-ink">Welcome to Luvia</h1>
              <CardDescription>
                A quiet, privacy-first space to track your cycle at your own pace—or optionally
                support someone you care about with Luvia Together.
              </CardDescription>
              <div className="grid gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRoleChoice("personal")}
                  className={`rounded-2xl border p-4 text-left transition-colors min-h-11 cursor-pointer ${
                    roleChoice === "personal"
                      ? "border-deep-love bg-soft-embrace/35"
                      : "border-border bg-surface hover:bg-soft-embrace/20"
                  }`}
                >
                  <p className="font-semibold text-ink">Track my cycle</p>
                  <p className="text-xs text-ink-muted mt-1">
                    Full personal app. No partner connection required.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setRoleChoice("partner")}
                  className={`rounded-2xl border p-4 text-left transition-colors min-h-11 cursor-pointer ${
                    roleChoice === "partner"
                      ? "border-deep-love bg-soft-embrace/35"
                      : "border-border bg-surface hover:bg-soft-embrace/20"
                  }`}
                >
                  <p className="font-semibold text-ink">Join as a partner</p>
                  <p className="text-xs text-ink-muted mt-1">
                    Support a chosen partner without submitting menstrual history.
                  </p>
                </button>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-soft-embrace/55 text-deep-love">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="font-serif text-3xl text-ink">Age &amp; privacy notice</h1>
              <CardDescription>
                Luvia V1.1 is designed for adults only. No exact birth date or photo is required.
              </CardDescription>
              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-3 rounded-xl border border-border bg-warm-care/60 p-3.5 text-sm cursor-pointer min-h-11">
                  <input
                    type="checkbox"
                    checked={adultConfirmed}
                    onChange={(e) => setAdultConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#850E35]"
                  />
                  <span>I confirm I am 18 years or older.</span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-border bg-warm-care/60 p-3.5 text-sm cursor-pointer min-h-11">
                  <input
                    type="checkbox"
                    checked={privacyConfirmed}
                    onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#850E35]"
                  />
                  <span>
                    I understand partner sharing is off by default and Phase 0 stores no real health
                    data.
                  </span>
                </label>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl text-ink">Optional preferences</h1>
              <CardDescription>
                Use a nickname you prefer—or skip straight ahead.
              </CardDescription>
              <div className="space-y-1.5">
                <Label htmlFor="onb-nickname">Nickname (optional)</Label>
                <Input
                  id="onb-nickname"
                  placeholder="How should Luvia greet you?"
                  autoComplete="off"
                />
              </div>
              <p className="text-xs text-ink-muted">
                Preview note: nothing entered here is saved or transmitted.
              </p>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl text-ink">Cycle baseline (optional)</h1>
              <CardDescription>
                {roleChoice === "partner"
                  ? "Partner accounts never need menstrual history. You can skip right ahead."
                  : "If you don't know your usual dates or length, choose skip—Luvia shows a learning state instead of guessing."}
              </CardDescription>
              {roleChoice === "personal" ? (
                <div className="grid gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="onb-cycle-length">Usual cycle length (days, optional)</Label>
                    <Input
                      id="onb-cycle-length"
                      type="number"
                      min={15}
                      max={90}
                      placeholder="I don't know"
                    />
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setStep(4)}
                    className="w-full"
                  >
                    I don&apos;t know — skip for now
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4 text-center py-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-wellness/30 text-ink">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="font-serif text-3xl text-ink">Preview ready</h1>
              <CardTitle className="sr-only">Onboarding preview complete</CardTitle>
              <CardDescription>
                In Phase 1, your verified setup will save securely to Supabase with owner-only RLS.
              </CardDescription>
              <div className="pt-2">
                <Link
                  href={roleChoice === "partner" ? "/partner/today" : "/today"}
                  className={buttonVariants({ variant: "primary", className: "w-full" })}
                >
                  Open {roleChoice === "partner" ? "Partner" : "Personal"} preview
                </Link>
              </div>
            </div>
          ) : null}

          {/* Controls */}
          {step < 4 ? (
            <div className="flex items-center justify-between gap-3 pt-6 border-t border-border">
              <Button
                variant="ghost"
                onClick={() => setStep((prev) => Math.max(0, prev - 1) as StepId)}
                disabled={step === 0}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              <Button
                variant="primary"
                onClick={() => setStep((prev) => Math.min(4, prev + 1) as StepId)}
                disabled={step === 1 && !canProceedFromEligibility}
              >
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </Card>
      </main>
    </div>
  );
}
