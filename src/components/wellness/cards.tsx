import { ShieldAlert } from "lucide-react";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

export function MedicalDisclaimer({ className }: { className?: string }) {
  return (
    <aside
      aria-label="Medical disclaimer"
      className={cn(
        "flex items-start gap-2.5 rounded-2xl border border-border bg-surface/90 px-4 py-3 text-xs leading-relaxed text-ink-muted",
        className,
      )}
    >
      <ShieldAlert
        className="h-4 w-4 shrink-0 mt-0.5 text-deep-love"
        aria-hidden="true"
      />
      <p>{BRAND.medicalDisclaimer}</p>
    </aside>
  );
}

export function QuoteCard({
  title,
  body,
  className,
}: {
  title?: string;
  body: string;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(48,28,37,0.04)]",
        className,
      )}
    >
      {title ? (
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-ink-muted mb-2">
          {title}
        </p>
      ) : null}
      <blockquote className="font-serif text-xl sm:text-2xl leading-snug text-ink italic">
        “{body}”
      </blockquote>
    </article>
  );
}
