import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { PreviewBanner } from "@/components/layout/app-shell";
import { Alert } from "@/components/ui/feedback";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export default function RegisterPage() {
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
            <h1 className="font-serif text-3xl text-ink mt-5">Create your account</h1>
            <p className="text-sm text-ink-muted mt-1">
              No exact birth date or profile photo is ever required.
            </p>
          </div>

          <Alert tone="info" title="Phase 0 registration scaffold">
            Verified email/password registration connects to Supabase Auth in Phase 1.
          </Alert>

          <Card>
            <form className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email</Label>
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="you@example.com"
                  disabled
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-password">Password</Label>
                <Input
                  id="reg-password"
                  type="password"
                  placeholder="At least 8 characters"
                  disabled
                />
              </div>

              <div className="rounded-xl border border-border bg-warm-care/70 p-3.5 space-y-2.5 text-xs text-ink">
                <p className="font-semibold inline-flex items-center gap-1.5 text-deep-love">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Required before continuing (FR-01)
                </p>
                <label className="flex items-start gap-2.5 cursor-not-allowed opacity-80">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#850E35]" disabled />
                  <span>I confirm I am an adult (18 years or older).</span>
                </label>
                <label className="flex items-start gap-2.5 cursor-not-allowed opacity-80">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#850E35]" disabled />
                  <span>
                    I acknowledge Luvia&apos;s privacy notice. My personal records remain private
                    unless I explicitly share them.
                  </span>
                </label>
              </div>

              <Link
                href="/onboarding"
                className={buttonVariants({ variant: "primary", className: "w-full" })}
              >
                Preview onboarding flow
              </Link>
            </form>

            <p className="mt-5 text-center text-xs text-ink-muted">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-deep-love hover:underline">
                Sign in
              </Link>
            </p>
          </Card>

          <MedicalDisclaimer />
        </div>
      </main>
    </div>
  );
}
