import Link from "next/link";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { PreviewBanner } from "@/components/layout/app-shell";
import { Alert } from "@/components/ui/feedback";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export default function LoginPage() {
  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <PreviewBanner />
      <main
        id="main-content"
        className="flex-1 flex items-center justify-center px-4 py-10"
      >
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <LuviaWordmark href="/" showTagline className="items-center" />
            <h1 className="font-serif text-3xl text-ink mt-5">Welcome back</h1>
            <p className="text-sm text-ink-muted mt-1">
              Sign in to your private Luvia space.
            </p>
          </div>

          <Alert tone="info" title="Phase 0 authentication scaffold">
            Live Supabase Auth sign-in connects in Phase 1. Do not enter real passwords or health
            data yet.
          </Alert>

          <Card>
            <form className="space-y-4" action="/today">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  disabled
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
                  disabled
                />
              </div>

              <Link
                href="/today"
                className={buttonVariants({ variant: "primary", className: "w-full" })}
              >
                Open synthetic personal preview
              </Link>
              <Link
                href="/partner/today"
                className={buttonVariants({ variant: "secondary", className: "w-full" })}
              >
                Open synthetic partner preview
              </Link>
            </form>

            <p className="mt-5 text-center text-xs text-ink-muted">
              New to Luvia?{" "}
              <Link href="/register" className="font-semibold text-deep-love hover:underline">
                Create account scaffold
              </Link>
            </p>
          </Card>

          <MedicalDisclaimer />
        </div>
      </main>
    </div>
  );
}
