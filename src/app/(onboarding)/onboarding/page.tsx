"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { PreviewBanner } from "@/components/layout/app-shell";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

type StepId = 0 | 1 | 2 | 3 | 4;
type RegularityOption = "regular" | "somewhat_irregular" | "irregular" | "unknown";

const STEP_LABELS = [
  "Welcome",
  "Eligibility",
  "Profile",
  "Cycle (optional)",
  "Ready",
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<StepId>(0);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [roleChoice, setRoleChoice] = useState<"personal" | "partner">("personal");
  const [nickname, setNickname] = useState("");
  const [goal, setGoal] = useState("");
  const [usualCycleLength, setUsualCycleLength] = useState("");
  const [usualPeriodDuration, setUsualPeriodDuration] = useState("");
  const [regularity, setRegularity] = useState<RegularityOption>("unknown");
  const [lastPeriodStart, setLastPeriodStart] = useState("");
  const [lastPeriodEnd, setLastPeriodEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => {
      if (active) setIsAuthenticated(Boolean(data.user));
    });
    return () => {
      active = false;
    };
  }, []);

  const canProceedFromEligibility = adultConfirmed && privacyConfirmed;

  async function handleFinish() {
    setError(null);
    if (!isAuthenticated) {
      setStep(4);
      return;
    }

    setSaving(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: roleChoice,
          adultEligible: true,
          privacyAcknowledged: true,
          nickname: nickname.trim() || null,
          timezone,
          goal: goal.trim() || null,
          regularity,
          usualCycleLength: usualCycleLength ? Number(usualCycleLength) : null,
          usualPeriodDuration: usualPeriodDuration ? Number(usualPeriodDuration) : null,
          lastPeriodStart: lastPeriodStart || null,
          lastPeriodEnd: lastPeriodEnd || null,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setError(json.message ?? "Unable to save onboarding preferences.");
        return;
      }
      router.push(json.redirectTo ?? (roleChoice === "partner" ? "/partner/today" : "/today"));
      router.refresh();
    } catch {
      setError("Network issue saving preferences. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      {!isAuthenticated ? <PreviewBanner /> : null}

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-lg px-4 py-8 sm:py-12 flex flex-col"
      >
        <div className="flex items-center justify-between gap-3 mb-6">
          <LuviaWordmark href="/" />
          <Badge variant={isAuthenticated ? "wellness" : "preview"}>
            Step {step + 1} of {STEP_LABELS.length}
          </Badge>
        </div>

        <ol aria-label="Onboarding progress" className="grid grid-cols-5 gap-1.5 mb-6">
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

        {error ? (
          <Alert tone="warning" className="mb-4">
            {error}
          </Alert>
        ) : null}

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
                    I understand all partner sharing permissions are off by default and private
                    records never share automatically.
                  </span>
                </label>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl text-ink">Optional preferences</h1>
              <CardDescription>
                Choose how Luvia greets you—or skip straight ahead.
              </CardDescription>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="onb-nickname">Nickname (optional)</Label>
                  <Input
                    id="onb-nickname"
                    placeholder="How should Luvia greet you?"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="onb-goal">Goal (optional)</Label>
                  <Input
                    id="onb-goal"
                    placeholder="e.g., understand patterns, gentle reminders"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    maxLength={80}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h1 className="font-serif text-3xl text-ink">Cycle baseline (optional)</h1>
              <CardDescription>
                {roleChoice === "partner"
                  ? "Partner accounts never need menstrual history. Continue to finish setup."
                  : "If you don't know your dates or cycle length, leave them blank—Luvia shows a learning state instead of guessing."}
              </CardDescription>
              {roleChoice === "personal" ? (
                <div className="grid gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-last-start">Last period start</Label>
                      <Input
                        id="onb-last-start"
                        type="date"
                        value={lastPeriodStart}
                        onChange={(e) => setLastPeriodStart(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-last-end">End date (optional)</Label>
                      <Input
                        id="onb-last-end"
                        type="date"
                        value={lastPeriodEnd}
                        onChange={(e) => setLastPeriodEnd(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-cycle-length">Usual cycle (days)</Label>
                      <Input
                        id="onb-cycle-length"
                        type="number"
                        min={15}
                        max={90}
                        placeholder="I don't know"
                        value={usualCycleLength}
                        onChange={(e) => setUsualCycleLength(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="onb-duration">Usual duration (days)</Label>
                      <Input
                        id="onb-duration"
                        type="number"
                        min={1}
                        max={14}
                        placeholder="I don't know"
                        value={usualPeriodDuration}
                        onChange={(e) => setUsualPeriodDuration(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="onb-regularity">Regularity</Label>
                    <select
                      id="onb-regularity"
                      value={regularity}
                      onChange={(e) => setRegularity(e.target.value as RegularityOption)}
                      className="flex min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                    >
                      <option value="unknown">I don&apos;t know</option>
                      <option value="regular">Mostly regular</option>
                      <option value="somewhat_irregular">Somewhat irregular</option>
                      <option value="irregular">Irregular</option>
                    </select>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setLastPeriodStart("");
                      setLastPeriodEnd("");
                      setUsualCycleLength("");
                      setUsualPeriodDuration("");
                      setRegularity("unknown");
                      void handleFinish();
                    }}
                    disabled={saving}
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
                Sign in or create an account to save your private profile and period history to
                Supabase with owner-only RLS.
              </CardDescription>
              <div className="pt-2 flex flex-col gap-2.5">
                <Link
                  href={roleChoice === "partner" ? "/partner/today" : "/today"}
                  className={buttonVariants({ variant: "primary", className: "w-full" })}
                >
                  Open {roleChoice === "partner" ? "Partner" : "Personal"} preview
                </Link>
                <Link
                  href="/register"
                  className={buttonVariants({ variant: "secondary", className: "w-full" })}
                >
                  Create account
                </Link>
              </div>
            </div>
          ) : null}

          {step < 4 ? (
            <div className="flex items-center justify-between gap-3 pt-6 border-t border-border">
              <Button
                variant="ghost"
                onClick={() => setStep((prev) => Math.max(0, prev - 1) as StepId)}
                disabled={step === 0 || saving}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Button>
              {step === 3 ? (
                <Button variant="primary" onClick={() => void handleFinish()} disabled={saving}>
                  {saving ? "Saving..." : isAuthenticated ? "Finish setup" : "Finish preview"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => setStep((prev) => Math.min(4, prev + 1) as StepId)}
                  disabled={step === 1 && !canProceedFromEligibility}
                >
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          ) : null}
        </Card>
      </main>
    </div>
  );
}
