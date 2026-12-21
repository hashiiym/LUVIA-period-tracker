"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Shield, Trash2, Users } from "lucide-react";
import { clearPrivateClientCaches } from "@/lib/security/headers";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export function SettingsClient({
  authenticated,
  initialNickname,
  initialPredictionMode,
  initialShowFertility,
  initialWeekStart,
  initialUsualCycleLength,
  initialUsualPeriodDuration,
  initialPeriodReminder = false,
  initialCheckinReminder = false,
  initialPartnerReminder = false,
  initialQuietStart = "22:00",
  initialQuietEnd = "08:00",
}: {
  authenticated: boolean;
  initialNickname: string;
  initialPredictionMode: "active" | "paused";
  initialShowFertility: boolean;
  initialWeekStart: 0 | 1;
  initialUsualCycleLength: number | null;
  initialUsualPeriodDuration: number | null;
  initialPeriodReminder?: boolean;
  initialCheckinReminder?: boolean;
  initialPartnerReminder?: boolean;
  initialQuietStart?: string;
  initialQuietEnd?: string;
}) {
  const router = useRouter();
  const [nickname, setNickname] = useState(initialNickname);
  const [predictionMode, setPredictionMode] = useState(initialPredictionMode);
  const [showFertility, setShowFertility] = useState(initialShowFertility);
  const [weekStart, setWeekStart] = useState<0 | 1>(initialWeekStart);
  const [cycleLen, setCycleLen] = useState(
    initialUsualCycleLength ? String(initialUsualCycleLength) : "",
  );
  const [periodDur, setPeriodDur] = useState(
    initialUsualPeriodDuration ? String(initialUsualPeriodDuration) : "",
  );
  const [clearConfirm, setClearConfirm] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [periodReminder, setPeriodReminder] = useState(initialPeriodReminder);
  const [checkinReminder, setCheckinReminder] = useState(initialCheckinReminder);
  const [partnerReminder, setPartnerReminder] = useState(initialPartnerReminder);
  const [quietStart, setQuietStart] = useState(initialQuietStart);
  const [quietEnd, setQuietEnd] = useState(initialQuietEnd);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
  } | null>(null);

  async function handleSavePreferences(event: React.FormEvent) {
    event.preventDefault();
    if (!authenticated) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim() || null,
          predictionMode,
          showFertilityEstimates: showFertility,
          weekStart,
          usualCycleLength: cycleLen ? Number(cycleLen) : null,
          usualPeriodDuration: periodDur ? Number(periodDur) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not save preferences." });
        return;
      }
      setFeedback({ tone: "success", text: "Preferences saved and forecasts updated." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveReminder(
    type: "period_estimate" | "daily_checkin" | "partner_checkin",
    enabled: boolean,
  ) {
    if (!authenticated) return;
    setBusy(true);
    try {
      const res = await fetch("/api/reminders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          enabled,
          quietStart: quietStart || null,
          quietEnd: quietEnd || null,
          discreetMode: true,
        }),
      });
      if (res.ok) {
        if (type === "period_estimate") setPeriodReminder(enabled);
        if (type === "daily_checkin") setCheckinReminder(enabled);
        if (type === "partner_checkin") setPartnerReminder(enabled);
        setFeedback({ tone: "success", text: "Discreet reminder preference saved." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleClearHistory() {
    if (!authenticated || clearConfirm !== "CLEAR") return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/privacy/clear-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "CLEAR" }),
      });
      if (!res.ok) {
        setFeedback({ tone: "warning", text: "Could not clear tracking history." });
        return;
      }
      setClearConfirm("");
      clearPrivateClientCaches();
      setFeedback({
        tone: "success",
        text: "Tracking history, forecasts, and active shared daily snapshots cleared.",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!authenticated || deleteConfirm !== "DELETE") return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/privacy/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not delete account." });
        return;
      }
      clearPrivateClientCaches();
      try {
        await createSupabaseBrowserClient().auth.signOut();
      } catch {
        // Ignore if session already removed server-side.
      }
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Settings {!authenticated ? "· Preview" : ""}
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Preferences &amp; privacy</h1>
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}

      <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <Users className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Luvia Together</CardTitle>
            <CardDescription>
              Manage optional partner sharing, consent preview, pause, and disconnect.
            </CardDescription>
          </div>
        </div>
        <Link href="/together" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          Open
        </Link>
      </Card>

      {authenticated ? (
        <>
          <Card>
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <CardTitle>Personal preferences</CardTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pref-nickname">Nickname</Label>
                  <Input
                    id="pref-nickname"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={40}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pref-week-start">Week starts on</Label>
                  <select
                    id="pref-week-start"
                    value={weekStart}
                    onChange={(e) => setWeekStart(Number(e.target.value) as 0 | 1)}
                    className="flex min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink"
                  >
                    <option value={1}>Monday</option>
                    <option value={0}>Sunday</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pref-cycle">Usual cycle length (days)</Label>
                  <Input
                    id="pref-cycle"
                    type="number"
                    min={15}
                    max={90}
                    placeholder="Optional"
                    value={cycleLen}
                    onChange={(e) => setCycleLen(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pref-duration">Usual period duration (days)</Label>
                  <Input
                    id="pref-duration"
                    type="number"
                    min={1}
                    max={14}
                    placeholder="Optional"
                    value={periodDur}
                    onChange={(e) => setPeriodDur(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1 text-sm">
                <label className="flex items-center gap-2.5 cursor-pointer min-h-9">
                  <input
                    type="checkbox"
                    checked={predictionMode === "paused"}
                    onChange={(e) => setPredictionMode(e.target.checked ? "paused" : "active")}
                    className="h-4 w-4 accent-[#850E35]"
                  />
                  <span>Pause cycle predictions (keep recorded history)</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer min-h-9">
                  <input
                    type="checkbox"
                    checked={showFertility}
                    onChange={(e) => setShowFertility(e.target.checked)}
                    className="h-4 w-4 accent-[#850E35]"
                  />
                  <span>Show optional personal-only educational fertile window (never shared)</span>
                </label>
              </div>

              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Saving..." : "Save preferences"}
              </Button>
            </form>
          </Card>

          {/* Data Export */}
          <Card className="space-y-3">
            <div className="flex items-start gap-3">
              <Download className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <CardTitle>Export your personal data</CardTitle>
                <CardDescription>
                  Downloads strictly your own authorized records. Never includes another
                  person&apos;s private information.
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="/api/privacy/export?format=json"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Download JSON
              </a>
              <a
                href="/api/privacy/export?format=csv"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Download CSV
              </a>
            </div>
          </Card>

          {/* Clear Tracking History */}
          <Card className="space-y-3">
            <CardTitle>Clear tracking history</CardTitle>
            <CardDescription>
              Deletes all recorded periods, daily logs, and derived forecasts. Also withdraws active
              shared daily updates and care requests. Type <strong>CLEAR</strong> to confirm.
            </CardDescription>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Input
                value={clearConfirm}
                onChange={(e) => setClearConfirm(e.target.value)}
                placeholder="Type CLEAR"
                aria-label="Type CLEAR to confirm clearing history"
              />
              <Button
                variant="secondary"
                disabled={busy || clearConfirm !== "CLEAR"}
                onClick={() => void handleClearHistory()}
              >
                Clear history
              </Button>
            </div>
          </Card>

          {/* Account Deletion */}
          <Card className="space-y-3 border-rose-bloom/40">
            <div className="flex items-start gap-3">
              <Trash2 className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <CardTitle>Delete account</CardTitle>
                <CardDescription>
                  Immediately disconnects active partner links, cancels pending reminders, and
                  deletes active personal records. Requires recent sign-in. Encrypted provider
                  backups expire on their separate retention cycle; previously viewed counterpart
                  copies cannot be recalled. Type <strong>DELETE</strong> to confirm.
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type DELETE"
                aria-label="Type DELETE to confirm account deletion"
              />
              <Button
                variant="danger"
                disabled={busy || deleteConfirm !== "DELETE"}
                onClick={() => void handleDeleteAccount()}
              >
                Delete account
              </Button>
            </div>
          </Card>
        </>
      ) : (
        <Alert tone="info" title="Sign in to manage preferences">
          <Link href="/login" className="font-semibold text-deep-love underline">
            Sign in
          </Link>{" "}
          to update cycle settings, export CSV/JSON records, or delete your account.
        </Alert>
      )}

      <Card className="space-y-3">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <CardTitle>Discreet reminders &amp; privacy</CardTitle>
            <CardDescription>
              Luvia&apos;s service worker caches only public static assets (manifest &amp; icon).
              Authenticated responses and partner summaries use <code>no-store</code> and are never
              stored offline. Default reminder copy stays generic: &ldquo;You have a Luvia
              update.&rdquo;
            </CardDescription>
            <Link
              href="/privacy"
              className="inline-block pt-1 text-xs font-semibold text-deep-love hover:underline"
            >
              Read Privacy &amp; Safety Notice →
            </Link>
          </div>
        </div>
        {authenticated ? (
          <div className="space-y-2.5 border-t border-border pt-3 text-sm">
            <label className="flex items-center justify-between gap-2 min-h-9 cursor-pointer">
              <span>Period estimate reminder (in-app)</span>
              <input
                type="checkbox"
                checked={periodReminder}
                onChange={(e) => void handleSaveReminder("period_estimate", e.target.checked)}
                className="h-4 w-4 accent-[#850E35]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 min-h-9 cursor-pointer">
              <span>Daily check-in reminder (in-app)</span>
              <input
                type="checkbox"
                checked={checkinReminder}
                onChange={(e) => void handleSaveReminder("daily_checkin", e.target.checked)}
                className="h-4 w-4 accent-[#850E35]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 min-h-9 cursor-pointer">
              <span>Partner check-in reminder (discreet)</span>
              <input
                type="checkbox"
                checked={partnerReminder}
                onChange={(e) => void handleSaveReminder("partner_checkin", e.target.checked)}
                className="h-4 w-4 accent-[#850E35]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <Label htmlFor="quiet-start">Quiet hours start</Label>
                <Input
                  id="quiet-start"
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quiet-end">Quiet hours end</Label>
                <Input
                  id="quiet-end"
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : null}
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
