import Link from "next/link";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";

export function LuviaWordmark({
  href,
  showTagline = false,
  inverted = false,
  className,
}: {
  href?: string;
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}) {
  const content = (
    <span className={cn("inline-flex flex-col leading-none", className)}>
      <span
        className={cn(
          "font-serif text-[1.75rem] tracking-tight leading-none",
          inverted ? "text-surface" : "text-deep-love",
        )}
      >
        {BRAND.name}
      </span>
      {showTagline ? (
        <span
          className={cn(
            "mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.22em]",
            inverted ? "text-soft-embrace" : "text-ink-muted",
          )}
        >
          {BRAND.tagline}
        </span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label={`${BRAND.title} home`}
        className="inline-flex items-center min-h-11 rounded-lg focus-visible:outline-2 focus-visible:outline-deep-love"
      >
        {content}
      </Link>
    );
  }
  return content;
}
