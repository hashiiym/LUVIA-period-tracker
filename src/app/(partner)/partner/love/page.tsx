import { Heart } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export default function PartnerLovePage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Love Notes · Phase 5 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Love Notes</h1>
      </div>

      <EmptyState
        icon={<Heart className="h-5 w-5" aria-hidden="true" />}
        title="Inbox preview is empty"
        description="Plain-text, editable supportive notes (up to 500 characters) with preview-before-send, mute, report, and block arrive in Phase 5."
      />

      <Card>
        <CardTitle className="mb-1">Intentional communication</CardTitle>
        <CardDescription>
          Luvia never auto-sends notes based on mood or cycle phase, and never includes media
          tracking links in MVP.
        </CardDescription>
      </Card>
    </div>
  );
}
