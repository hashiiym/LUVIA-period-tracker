import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { QuoteCard, MedicalDisclaimer } from "@/components/wellness/cards";
import { SYNTHETIC_QUOTES } from "@/lib/fixtures/synthetic-preview";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PersonalCarePage() {
  let quotes: Array<{ id: string; title: string; body: string }> = [...SYNTHETIC_QUOTES];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: rows } = await supabase
          .from("wellness_messages")
          .select("id, title, body")
          .eq("active", true)
          .limit(10);
        if (rows && rows.length > 0) {
          quotes = rows;
        }
      }
    } catch {
      quotes = [...SYNTHETIC_QUOTES];
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Care &amp; daily quotes
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Messages &amp; care</h1>
      </div>

      <div className="space-y-4">
        {quotes.map((quote) => (
          <QuoteCard key={quote.id} title={quote.title} body={quote.body} />
        ))}
      </div>

      <Card>
        <CardTitle className="mb-1">Reviewed education library (P1)</CardTitle>
        <CardDescription>
          Upcoming reviewed articles will include reputable sources, reviewer attribution, review
          date, and clear educational disclaimers—no unverified treatments.
        </CardDescription>
      </Card>

      <MedicalDisclaimer />
    </div>
  );
}
