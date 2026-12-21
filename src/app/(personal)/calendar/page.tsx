import { Calendar } from "lucide-react";
import { PhaseLegend } from "@/components/calendar/phase-legend";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export default function PersonalCalendarPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Calendar · Phase 1 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Your cycle calendar</h1>
      </div>

      <EmptyState
        icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
        title="No confirmed periods recorded yet"
        description="Interactive month/year navigation, confirmed episodes, and next-cycle estimates connect in Phase 1 using local calendar dates."
      />

      <Card>
        <CardTitle className="mb-1">Accessible phase legend</CardTitle>
        <CardDescription className="mb-4">
          Confirmed dates and estimated phases are always distinguished by pattern, symbol, text,
          and colour. Safe days are never marked.
        </CardDescription>
        <PhaseLegend includeOvulation />
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
