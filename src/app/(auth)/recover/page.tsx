import Link from "next/link";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { PreviewBanner } from "@/components/layout/app-shell";
import { Alert } from "@/components/ui/feedback";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export default function RecoverPage() {
  return (
    <div className="min-h-svh flex flex-col bg-warm-care">
      <PreviewBanner />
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

          <Alert tone="info" title="Phase 0 recovery scaffold">
            Safe recovery emails connect to Supabase Auth in Phase 1.
          </Alert>

          <Card className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="recover-email">Email</Label>
              <Input
                id="recover-email"
                type="email"
                placeholder="you@example.com"
                disabled
              />
            </div>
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
