"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { AuthDivider, GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { authCredentialsSchema } from "@/lib/validation/schemas";
import {
  clearPostAuthNextCookie,
  getAuthErrorMessage,
  sanitizeInternalNextPath,
} from "@/lib/security/redirects";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeInternalNextPath(searchParams.get("next"));
  const initialError = getAuthErrorMessage(searchParams.get("error"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const configured = isSupabaseConfigured();

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = authCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError("Enter a valid email and a password of at least 8 characters.");
      return;
    }

    if (!configured) {
      setError("Authentication is not configured in this environment.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (signInError) {
        // Generic message avoids exposing whether an email account exists.
        setError("Unable to sign in with those credentials. Please check and try again.");
        return;
      }

      clearPostAuthNextCookie();
      if (nextPath) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      // Resolve server-verified onboarding status & existing mode.
      const destRes = await fetch("/api/auth/destination", { cache: "no-store" });
      if (destRes.ok) {
        const destJson = await destRes.json();
        router.push(destJson.redirectTo ?? "/today");
      } else {
        router.push("/today");
      }
      router.refresh();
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
        <h1 className="font-serif text-3xl text-ink mt-5">Welcome back</h1>
        <p className="text-sm text-ink-muted mt-1">
          Sign in to your private Luvia space.
        </p>
      </div>

      {error ? (
        <Alert tone="warning" title="Sign-in issue">
          {error}
        </Alert>
      ) : null}

      <Card className="space-y-4">
        {/* Primary authentication action */}
        <GoogleSignInButton
          nextPath={nextPath}
          onError={(msg) => setError(msg)}
          disabled={loading}
        />

        <AuthDivider />

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/recover"
                className="text-xs font-semibold text-deep-love hover:underline min-h-8 inline-flex items-center"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in with email"}
          </Button>

          <Link
            href="/today"
            className={buttonVariants({ variant: "secondary", className: "w-full" })}
          >
            Explore synthetic preview
          </Link>
        </form>

        <p className="text-center text-xs text-ink-muted">
          New to Luvia?{" "}
          <Link
            href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
            className="font-semibold text-deep-love hover:underline"
          >
            Create an account
          </Link>
        </p>
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-10"
      >
        <Suspense
          fallback={
            <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center text-sm text-ink-muted">
              Loading sign-in…
            </div>
          }
        >
          <LoginFormContent />
        </Suspense>
      </main>
    </div>
  );
}
