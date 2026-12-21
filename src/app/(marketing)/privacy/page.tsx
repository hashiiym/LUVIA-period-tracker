import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { BRAND } from "@/config/brand";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-svh bg-warm-care text-ink">
      <header className="border-b border-border bg-warm-care/95">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <LuviaWordmark href="/" showTagline />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-deep-love hover:underline min-h-11"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-5">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Privacy &amp; Safety Notice · V1.1
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-ink">
            How Luvia protects your privacy
          </h1>
          <p className="text-sm text-ink-muted">
            Effective for the V1.1 development prototype baseline (adults 18+ only).
          </p>
        </div>

        <Card className="space-y-2">
          <CardTitle>1. Data we collect &amp; why</CardTitle>
          <CardDescription>
            Luvia stores only the account and wellness records you choose to provide (optional
            nickname, timezone, period dates, daily mood/symptom logs, preferences, and optional
            Together connection consent records). No exact birth date, profile photo, or precise
            GPS location is required. Luvia never sells health data, shows targeted health ads, or
            sends health records to third-party analytics or external AI services.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <CardTitle>2. Partner sharing &amp; consent withdrawal</CardTitle>
          <CardDescription>
            All Luvia Together sharing scopes start OFF by default. Connected partners never receive
            direct access to raw period, daily log, or prediction tables. Private journal notes,
            pain scores, flow detail, sexual activity, pregnancy information, and fertility
            estimates never share. You may pause sharing, revoke any individual scope, disconnect,
            or block at any time without partner approval.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <CardTitle>3. Export, clearing history &amp; account deletion</CardTitle>
          <CardDescription>
            You can export your own records as JSON or CSV, clear tracking history, or permanently
            delete your account from Settings. Account deletion requires recent sign-in, immediately
            disconnects active connections, cancels pending reminders, and removes active records.
            Encrypted infrastructure backups expire separately according to provider retention
            cycles. Information previously viewed or screenshotted by a counterpart cannot be
            recalled.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <CardTitle>4. Discreet notifications &amp; offline storage</CardTitle>
          <CardDescription>
            Default notification wording stays generic (&ldquo;{BRAND.privacyLockScreenCopy}&rdquo;)
            with zero names, moods, period dates, or phases. Luvia&apos;s service worker caches
            only public static assets (manifest and icon)—never authenticated health responses or
            partner summaries.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <CardTitle>5. When to seek professional or safety support</CardTitle>
          <CardDescription>
            If you experience severe pain, unusually heavy bleeding, dizziness/fainting, fever with
            pelvic pain, or persistent unexpected cycle changes, please consult a qualified
            healthcare professional. If you feel unsafe or experience unwanted contact inside
            Luvia Together, use Block and Report in Connection &amp; Consent settings immediately.
          </CardDescription>
        </Card>

        <Card className="space-y-2">
          <CardTitle>6. Pre-launch compliance &amp; grievance contact</CardTitle>
          <CardDescription>
            This prototype is a development specification and not a clinical certification. Applicable
            data protection obligations (including India&apos;s DPDP Act), formal grievance contact
            channels, and backup retention policies must be reviewed and published before any public
            launch with real user health data.
          </CardDescription>
        </Card>

        <MedicalDisclaimer />
      </main>
    </div>
  );
}
