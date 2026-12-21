import { QuoteCard, MedicalDisclaimer } from "@/components/wellness/cards";
import { SYNTHETIC_QUOTES } from "@/lib/fixtures/synthetic-preview";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export default function PersonalCarePage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Care · Phase 2 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Messages &amp; care</h1>
      </div>

      <div className="space-y-4">
        {SYNTHETIC_QUOTES.map((quote) => (
          <QuoteCard key={quote.id} title={quote.title} body={quote.body} />
        ))}
      </div>

      <Card>
        <CardTitle className="mb-1">Reviewed education library (P1)</CardTitle>
        <CardDescription>
          Future articles will include reputable sources, reviewer attribution, review date, and
          clear educational disclaimers—no unverified treatments.
        </CardDescription>
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
