import { PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export default function PersonalLogPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Daily log · Phase 1/2 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Track how you feel</h1>
      </div>

      <EmptyState
        icon={<PlusCircle className="h-5 w-5" aria-hidden="true" />}
        title="Period & daily health logging arrives next"
        description="Period CRUD (Phase 1) and optional daily mood, symptom, pain, sleep, hydration, and private journal notes (Phase 2) save strictly to your private owner-only account."
      />

      <Card>
        <CardTitle className="mb-2">Private by design</CardTitle>
        <CardDescription className="mb-3">
          No daily log is ever shared automatically. Private journal notes, pain scores, flow
          details, and full symptom logs are never shared with partners in V1.1.
        </CardDescription>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">Period dates (Phase 1)</Badge>
          <Badge variant="outline">Moods &amp; symptoms (Phase 2)</Badge>
          <Badge variant="outline">Private notes (Never shared)</Badge>
        </div>
      </Card>
    </div>
  );
}
