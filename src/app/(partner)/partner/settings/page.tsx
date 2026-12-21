import { Shield, UserX } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export default function PartnerSettingsPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Partner settings · Scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Connection &amp; privacy</h1>
      </div>

      <div className="grid gap-4">
        <Card className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Reminders &amp; discreet wording</CardTitle>
            <CardDescription>
              Optional opt-in reminders always use neutral wording: &ldquo;You have a Luvia
              update.&rdquo; Quiet hours and mute controls arrive in Phase 5.
            </CardDescription>
          </div>
        </Card>

        <Card className="flex items-start gap-3">
          <UserX className="h-5 w-5 text-deep-love shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <CardTitle>Disconnect, mute, or block anytime</CardTitle>
            <CardDescription>
              Either participant can leave, mute contact, report abuse, or block immediately
              without needing approval. Disconnecting is terminal and requires a fresh invite to
              reconnect.
            </CardDescription>
          </div>
        </Card>
      </div>
    </div>
  );
}
