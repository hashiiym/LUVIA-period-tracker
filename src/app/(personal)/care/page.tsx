import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SYNTHETIC_QUOTES } from "@/lib/fixtures/synthetic-preview";
import { CareClient, type CareArticleItem } from "@/components/wellness/care-client";

export const dynamic = "force-dynamic";

export default async function PersonalCarePage() {
  let authenticated = false;
  let quotes: Array<{ id: string; title: string; body: string }> = [...SYNTHETIC_QUOTES];
  let favIds: string[] = [];
  let articles: CareArticleItem[] = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        authenticated = true;
        const [{ data: msgRows }, { data: favRows }, { data: articleRows }] =
          await Promise.all([
            supabase
              .from("wellness_messages")
              .select("id, title, body")
              .eq("active", true)
              .limit(20),
            supabase
              .from("favourite_messages")
              .select("message_id")
              .eq("user_id", user.id),
            supabase
              .from("wellness_articles")
              .select("id, slug, title, summary, content, category, sources, reviewer, reviewed_at")
              .eq("status", "published")
              .order("category", { ascending: true }),
          ]);

        if (msgRows && msgRows.length > 0) quotes = msgRows;
        favIds = (favRows ?? []).map((f) => f.message_id);
        articles = (articleRows ?? []).map((a) => ({
          id: a.id,
          slug: a.slug,
          title: a.title,
          summary: a.summary,
          content: a.content,
          category: a.category,
          sources: Array.isArray(a.sources)
            ? (a.sources as Array<{ name: string; url: string }>)
            : [],
          reviewer: a.reviewer,
          reviewed_at: a.reviewed_at,
        }));
      }
    } catch {
      quotes = [...SYNTHETIC_QUOTES];
    }
  }

  return (
    <CareClient
      authenticated={authenticated}
      quotes={quotes}
      initialFavouriteIds={favIds}
      articles={articles}
    />
  );
}
