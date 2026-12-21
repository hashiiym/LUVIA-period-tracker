"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, PauseCircle, Send, ShieldCheck } from "lucide-react";
import { BRAND } from "@/config/brand";
import type { PartnerSummaryDTO } from "@/types/domain";
import { getSuggestedMessages } from "@/lib/together/suggestions";
import { registerCacheClearListener } from "@/lib/security/headers";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { QuoteCard } from "@/components/wellness/cards";
import { SYNTHETIC_SUPPORT_SUGGESTIONS } from "@/lib/fixtures/synthetic-preview";

export function PartnerCareClient({ authenticated }: { authenticated: boolean }) {
  const [summary, setSummary] = useState<PartnerSummaryDTO | null>(null);
  const [status, setStatus] = useState<"loading" | "not_connected" | "paused" | "active">(
    authenticated ? "loading" : "not_connected",
  );

  const loadSummary = useCallback(async () => {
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
    } catch {
      setSummary(null);
    }
  }, [authenticated]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSummary();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSummary]);

  useEffect(() => {
    return registerCacheClearListener(() => {
      setSummary(null);
      setStatus("not_connected");
    });
  }, []);

  const requestsSpace = Boolean(
    summary?.careRequest?.selections.includes("personal_space"),
  );

  const suggestions =
    authenticated && status === "active" && summary
      ? getSuggestedMessages({
          careSelections: summary.careRequest?.selections ?? null,
          sharedMood: summary.moodToday?.mood ?? null,
          permittedPhase: summary.currentPhase?.phase ?? null,
        })
      : authenticated
        ? getSuggestedMessages({})
        : [...SYNTHETIC_SUPPORT_SUGGESTIONS];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Partner care · {BRAND.togetherName}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Thoughtful support</h1>
          <p className="text-sm text-ink-muted mt-1">
            Curated, respectful guidance—helpful even when all sharing scopes are turned off.
          </p>
        </div>
        {authenticated && status === "active" ? (
          <Badge variant="wellness">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {BRAND.sharedBadgeLabel}
          </Badge>
        ) : null}
      </div>

      {authenticated && status === "paused" ? (
        <Alert tone="info" title="Sharing is paused">
          <span className="inline-flex items-center gap-1.5">
            <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Shared cycle details are hidden while paused. Neutral supportive suggestions remain
            available below.
          </span>
        </Alert>
      ) : null}

      {requestsSpace ? (
        <Alert tone="info" title="Personal space requested">
          Your partner asked for personal space right now. Check-in prompts are paused to respect
          their boundary—send a low-pressure note only if appropriate.
        </Alert>
      ) : null}

      <div className="space-y-4">
        {suggestions.map((item) => {
          const text = "body" in item ? item.body : item.message;
          return (
            <div key={item.context + text} className="space-y-2">
              <QuoteCard title={item.context} body={text} />
              {authenticated && status === "active" ? (
                <div className="flex justify-end">
                  <Link
                    href={`/partner/love?draft=${encodeURIComponent(text)}`}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    <Send className="h-3.5 w-3.5 text-deep-love" aria-hidden="true" />
                    Edit &amp; send in Love Notes
                  </Link>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <Card className="space-y-2">
        <CardTitle className="inline-flex items-center gap-2">
          <Heart className="h-4 w-4 text-deep-love" aria-hidden="true" />
          Respecting boundaries &amp; tone
        </CardTitle>
        <CardDescription>
          When someone asks for personal space, check-in prompts pause automatically. Messages
          never assign emotions, sexual desire, or conflict to cycle phases, and nothing is ever
          sent automatically on your behalf.
        </CardDescription>
      </Card>
    </div>
  );
}
