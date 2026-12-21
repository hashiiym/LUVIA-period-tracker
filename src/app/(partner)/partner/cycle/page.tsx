import { Calendar } from "lucide-react";
import { BRAND } from "@/config/brand";
import { PhaseLegend } from "@/components/calendar/phase-legend";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export default function PartnerCyclePage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Partner cycle summary · Phase 4 scaffold
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Permitted calendar</h1>
        </div>
        <Badge variant="outline">{BRAND.sharedBadgeLabel}</Badge>
      </div>

      <EmptyState
        icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
        title="No approved dates shared"
        description="The partner calendar shows only explicitly approved period dates or estimated ranges—never detailed personal logs, hidden event counts, or fertility estimates."
      />

      <Card>
        <CardTitle className="mb-1">Partner-safe legend</CardTitle>
        <CardDescription className="mb-4">
          Ovulation and fertile-window markers are permanently excluded from partner views.
        </CardDescription>
        <PhaseLegend includeOvulation={false} />
      </Card>
    </div>
  );
}
