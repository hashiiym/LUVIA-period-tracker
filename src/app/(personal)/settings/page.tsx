import Link from "next/link";
import { Download, Shield, Trash2, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export default function PersonalSettingsPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Settings · Scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Preferences &amp; privacy</h1>
      </div>

      <div className="grid gap-4">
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
          <Link
            href="/together"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Open
          </Link>
        </Card>

        <Card className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Discreet reminders &amp; privacy</CardTitle>
            <CardDescription>
              Default lock-screen text stays generic: &ldquo;You have a Luvia update.&rdquo; No
              names, moods, period dates, or phases in notification payloads (Phase 5/6).
            </CardDescription>
          </div>
        </Card>

        <Card className="flex items-start gap-3">
          <Download className="h-5 w-5 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Personal CSV / JSON export (Phase 6)</CardTitle>
            <CardDescription>
              Export only your own authorized records—never another person&apos;s private data.
            </CardDescription>
          </div>
        </Card>

        <Card className="flex items-start gap-3">
          <Trash2 className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Clear history &amp; account deletion (Phase 6)</CardTitle>
            <CardDescription>
              Destructive actions require recent reauthentication and immediately revoke active
              connections and pending reminders.
            </CardDescription>
          </div>
        </Card>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
