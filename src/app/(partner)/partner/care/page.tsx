import { SYNTHETIC_SUPPORT_SUGGESTIONS } from "@/lib/fixtures/synthetic-preview";
import { QuoteCard } from "@/components/wellness/cards";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export default function PartnerCarePage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Partner care · Phase 5 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Thoughtful support</h1>
        <p className="text-sm text-ink-muted mt-1">
          Helpful even when all sharing scopes are turned off.
        </p>
      </div>

      <div className="space-y-4">
        {SYNTHETIC_SUPPORT_SUGGESTIONS.map((item) => (
          <QuoteCard key={item.context} title={item.context} body={item.message} />
        ))}
      </div>

      <Card>
        <CardTitle className="mb-1">Respecting personal space</CardTitle>
        <CardDescription>
          When someone asks for personal space, check-in prompts pause automatically. Messages
          never assign emotions or conflict to cycle phases.
        </CardDescription>
      </Card>
    </div>
  );
}
