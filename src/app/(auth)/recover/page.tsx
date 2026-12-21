"use client";

import { useState } from "react";
import Link from "next/link";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { z } from "zod";

const emailSchema = z.string().trim().email();

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!emailSchema.safeParse(email).success) {
      setError("Enter a valid email address.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("Recovery is not configured in this environment.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
    } catch {
      // Intentionally suppress existence/transport details to prevent enumeration.
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  }

  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-10"
      >
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <LuviaWordmark href="/" className="items-center" />
            <h1 className="font-serif text-3xl text-ink mt-5">Reset password</h1>
            <p className="text-sm text-ink-muted mt-1">
              Account recovery never reveals whether an email exists.
            </p>
          </div>

          {error ? <Alert tone="warning">{error}</Alert> : null}
          {submitted ? (
            <Alert tone="success" title="Request received">
              If an account matches that email, a password reset link has been sent.
            </Alert>
          ) : null}

          <Card className="space-y-4">
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="recover-email">Email</Label>
                <Input
                  id="recover-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Sending..." : "Send reset link"}
              </Button>
            </form>
            <Link
              href="/login"
              className={buttonVariants({ variant: "secondary", className: "w-full" })}
            >
              Back to sign in
            </Link>
          </Card>
        </div>
      </main>
    </div>
  );
}
