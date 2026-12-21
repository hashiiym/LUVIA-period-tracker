import { BarChart3 } from "lucide-react";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { MedicalDisclaimer } from "@/components/wellness/cards";

export default function PersonalInsightsPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Insights · Phase 3 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">History &amp; patterns</h1>
      </div>

      <EmptyState
        icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
        title="Not enough recorded history yet"
        description="Average cycle length, bleeding duration, variability, and descriptive trend charts will compute strictly from confirmed records in Phase 3."
      />

      <Card>
        <CardTitle className="mb-1">Honest definitions</CardTitle>
        <CardDescription>
          Missing days are never counted as symptom-free. Phase and symptom summaries are strictly
          descriptive—never causal or diagnostic.
        </CardDescription>
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
