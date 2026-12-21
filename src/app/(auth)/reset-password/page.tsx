"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { Alert } from "@/components/ui/feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError("Your reset link may have expired. Request a new one and try again.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/today"), 1500);
    } catch {
      setError("Unable to update password right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <LuviaWordmark href="/" className="items-center" />
            <h1 className="font-serif text-3xl text-ink mt-5">Set new password</h1>
            <p className="text-sm text-ink-muted mt-1">
              Choose a strong password of at least 8 characters.
            </p>
          </div>
          {error ? <Alert tone="warning">{error}</Alert> : null}
          {done ? (
            <Alert tone="success" title="Password updated">
              Redirecting you to your private dashboard…
            </Alert>
          ) : null}
          <Card>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading || done}>
                {loading ? "Updating..." : "Update password"}
              </Button>
              <Link
                href="/login"
                className={buttonVariants({ variant: "ghost", className: "w-full" })}
              >
                Back to sign in
              </Link>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
