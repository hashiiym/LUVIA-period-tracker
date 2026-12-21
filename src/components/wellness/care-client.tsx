"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { cn } from "@/lib/utils";
import { CareArt } from "@/components/wellness/wellness-visuals";

interface QuoteItem {
  id: string;
  title: string;
  body: string;
}

interface ArticleSource {
  name: string;
  url: string;
}

export interface CareArticleItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  sources: ArticleSource[];
  reviewer: string | null;
  reviewed_at: string | null;
}

export function CareClient({
  authenticated,
  quotes,
  initialFavouriteIds,
  articles,
}: {
  authenticated: boolean;
  quotes: QuoteItem[];
  initialFavouriteIds: string[];
  articles: CareArticleItem[];
}) {
  const [favIds, setFavIds] = useState<string[]>(initialFavouriteIds);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [openArticleId, setOpenArticleId] = useState<string | null>(null);
  const [showFavouritesOnly, setShowFavouritesOnly] = useState(false);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(articles.map((a) => a.category)))],
    [articles],
  );

  const visibleQuotes = showFavouritesOnly
    ? quotes.filter((q) => favIds.includes(q.id))
    : quotes;

  const visibleArticles =
    categoryFilter === "All"
      ? articles
      : articles.filter((a) => a.category === categoryFilter);

  async function toggleFavourite(messageId: string) {
    if (!authenticated) return;
    const isFav = favIds.includes(messageId);
    // Optimistic update
    setFavIds((prev) =>
      isFav ? prev.filter((id) => id !== messageId) : [...prev, messageId],
    );
    const res = await fetch(
      isFav
        ? `/api/wellness/favourites?messageId=${encodeURIComponent(messageId)}`
        : "/api/wellness/favourites",
      {
        method: isFav ? "DELETE" : "POST",
        headers: isFav ? undefined : { "Content-Type": "application/json" },
        body: isFav ? undefined : JSON.stringify({ messageId }),
      },
    );
    if (!res.ok) {
      // Revert on failure
      setFavIds((prev) =>
        isFav ? [...prev, messageId] : prev.filter((id) => id !== messageId),
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Care &amp; education
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Messages &amp; care</h1>
      </div>

      {/* Curated Daily Quotes + Favourites */}
      <section className="space-y-3" aria-labelledby="quotes-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="quotes-heading" className="text-sm font-semibold text-ink">
            Curated daily messages
          </h2>
          {authenticated ? (
            <button
              type="button"
              onClick={() => setShowFavouritesOnly((v) => !v)}
              aria-pressed={showFavouritesOnly}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold min-h-9 cursor-pointer",
                showFavouritesOnly
                  ? "bg-deep-love text-surface border-deep-love"
                  : "bg-surface text-ink border-border hover:bg-soft-embrace/25",
              )}
            >
              <Heart className="h-3 w-3" fill={showFavouritesOnly ? "currentColor" : "none"} />
              Favourites ({favIds.length})
            </button>
          ) : null}
        </div>

        {visibleQuotes.length === 0 ? (
          <Card>
            <CardDescription>
              No favourite messages saved yet. Tap the heart on any quote to keep it here.
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleQuotes.map((quote) => {
              const isFav = favIds.includes(quote.id);
              return (
                <Card key={quote.id} className="space-y-2 bg-gradient-to-br from-surface to-[#ffe6eb]">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-ink-muted">
                      {quote.title}
                    </p>
                    {authenticated ? (
                      <button
                        type="button"
                        onClick={() => void toggleFavourite(quote.id)}
                        aria-label={isFav ? `Remove ${quote.title} from favourites` : `Save ${quote.title} to favourites`}
                        aria-pressed={isFav}
                        className={cn(
                          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                          isFav
                            ? "border-rose-bloom/40 bg-soft-embrace/55 text-deep-love"
                            : "border-border bg-surface text-ink-muted hover:text-deep-love",
                        )}
                      >
                        <Heart className="h-4 w-4" fill={isFav ? "currentColor" : "none"} />
                      </button>
                    ) : null}
                  </div>
                  <blockquote className="font-serif text-xl sm:text-2xl leading-snug text-ink italic">
                    “{quote.body}”
                  </blockquote>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Educational Article Library */}
      <section className="space-y-3" aria-labelledby="library-heading">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-deep-love" aria-hidden="true" />
          <h2 id="library-heading" className="text-sm font-semibold text-ink">
            Care article library
          </h2>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter articles by category">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              aria-pressed={categoryFilter === cat}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold min-h-9 cursor-pointer",
                categoryFilter === cat
                  ? "bg-deep-love text-surface border-deep-love"
                  : "bg-surface text-ink border-border hover:bg-soft-embrace/25",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {visibleArticles.length === 0 ? (
          <Card>
            <CardDescription>
              Educational articles load once <code>supabase/seed.sql</code> is applied.
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-3">
            {visibleArticles.map((article) => {
              const isOpen = openArticleId === article.id;
              return (
                <Card key={article.id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <CareArt category={article.category} />
                    <div className="min-w-0 flex-1 basis-36">
                      <Badge variant="outline" className="mb-2">
                        {article.category}
                      </Badge>
                      <CardTitle>{article.title}</CardTitle>
                      <CardDescription className="mt-1">{article.summary}</CardDescription>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenArticleId(isOpen ? null : article.id)}
                      aria-expanded={isOpen}
                      className="rounded-xl border border-border bg-warm-care px-3.5 py-2 text-xs font-semibold text-deep-love min-h-10 cursor-pointer shrink-0 hover:bg-soft-embrace/30"
                    >
                      {isOpen ? "Close" : "Read"}
                    </button>
                  </div>

                  {isOpen ? (
                    <div className="space-y-3 border-t border-border pt-3 text-sm leading-relaxed text-ink">
                      <p>{article.content}</p>
                      {article.sources.length > 0 ? (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                            Reputable sources
                          </p>
                          <ul className="space-y-1 text-xs">
                            {article.sources.map((src) => (
                              <li key={src.url}>
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-deep-love hover:underline"
                                >
                                  {src.name}
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      <p className="text-[0.7rem] text-ink-muted">
                        {article.reviewer ? `Status: ${article.reviewer}` : ""}
                        {article.reviewed_at
                          ? ` · Updated ${new Date(article.reviewed_at).toLocaleDateString()}`
                          : ""}
                      </p>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <MedicalDisclaimer />
    </div>
  );
}
