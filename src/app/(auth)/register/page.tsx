"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { AuthDivider, GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { adultEligibilitySchema, authCredentialsSchema } from "@/lib/validation/schemas";
import {
  clearPostAuthNextCookie,
  sanitizeInternalNextPath,
  setPostAuthNextCookie,
} from "@/lib/security/redirects";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeInternalNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adultEligible, setAdultEligible] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleResend() {
    if (!email.trim() || !configured) return;
    setResending(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (resendErr) {
        if (resendErr.status === 429 || resendErr.code === "over_email_send_rate_limit") {
          setError(
            "Email sending rate limit reached on Supabase's default mail server. Try Google sign-in above, wait a bit, or confirm the test user in Supabase Dashboard → Authentication → Users.",
          );
          return;
        }
        setError("Could not resend the verification email right now. Please try again shortly.");
        return;
      }
      setSuccess(
        "Verification email resent. Check your inbox, Spam, and Promotions folders.",
      );
    } catch {
      setError("Unable to reach authentication service. Please try again.");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const creds = authCredentialsSchema.safeParse({ email, password });
    if (!creds.success) {
      setError("Enter a valid email and a password of at least 8 characters.");
      return;
    }

    const consent = adultEligibilitySchema.safeParse({
      adultEligible,
      privacyAcknowledged,
    });
    if (!consent.success) {
      setError("Please confirm you are 18+ and acknowledge the privacy notice.");
      return;
    }

    if (!configured) {
      setError("Registration is not configured in this environment.");
      return;
    }

    setLoading(true);
    try {
      if (nextPath) {
        setPostAuthNextCookie(nextPath);
      } else {
        clearPostAuthNextCookie();
      }
      const supabase = createSupabaseBrowserClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: creds.data.email,
        password: creds.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            adult_eligible: true,
          },
        },
      });
      if (signUpError) {
        if (
          signUpError.status === 429 ||
          signUpError.code === "over_email_send_rate_limit"
        ) {
          setError(
            "Email rate limit reached on Supabase's free default sender. You can continue with Google above instead.",
          );
          return;
        }
        setError("Unable to create your account right now. Please try again.");
        return;
      }
      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }
      setSuccess(
        "Check your email to verify your account, then return to complete onboarding.",
      );
    } catch {
      setError("Unable to reach authentication service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="text-center">
        <LuviaWordmark href="/" showTagline className="items-center" />
        <h1 className="font-serif text-3xl text-ink mt-5">Create your account</h1>
        <p className="text-sm text-ink-muted mt-1">
          No exact birth date or profile photo is ever required.
        </p>
      </div>

      {error ? (
        <Alert tone="warning" title="Registration issue">
          {error}
        </Alert>
      ) : null}

      {success ? (
        <Alert tone="success" title="Verify your email">
          <div className="space-y-2.5">
            <p>{success}</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleResend()}
              disabled={resending}
            >
              {resending ? "Resending..." : "Resend verification email"}
            </Button>
          </div>
        </Alert>
      ) : null}

      <Card className="space-y-4">
        {/* Primary registration action */}
        <GoogleSignInButton
          nextPath={nextPath}
          onError={(msg) => setError(msg)}
          disabled={loading}
        />

        <p className="text-[0.7rem] text-center text-ink-muted leading-relaxed">
          You&apos;ll choose Personal or Partner Mode and confirm age &amp; privacy consent in the
          next step.
        </p>

        <AuthDivider label="or register with email" />

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Email</Label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="rounded-xl border border-border bg-warm-care/70 p-3.5 space-y-2.5 text-xs text-ink">
            <p className="font-semibold inline-flex items-center gap-1.5 text-deep-love">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Required before continuing (FR-01)
            </p>
            <label className="flex items-start gap-2.5 cursor-pointer min-h-9">
              <input
                type="checkbox"
                checked={adultEligible}
                onChange={(e) => setAdultEligible(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#850E35]"
              />
              <span>I confirm I am an adult (18 years or older).</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer min-h-9">
              <input
                type="checkbox"
                checked={privacyAcknowledged}
                onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#850E35]"
              />
              <span>
                I acknowledge Luvia&apos;s privacy notice. My personal records remain private
                unless I explicitly share them.
              </span>
            </label>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Creating account..." : "Create account with email"}
          </Button>

          <Link
            href="/onboarding"
            className={buttonVariants({ variant: "secondary", className: "w-full" })}
          >
            Preview onboarding flow
          </Link>
        </form>

        <p className="text-center text-xs text-ink-muted">
          Already have an account?{" "}
          <Link
            href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
            className="font-semibold text-deep-love hover:underline"
          >
            Sign in
          </Link>
        </p>
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-10"
      >
        <Suspense
          fallback={
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
              Loading registration…
            </div>
          }
        >
          <RegisterFormContent />
        </Suspense>
      </main>
    </div>
  );
}
