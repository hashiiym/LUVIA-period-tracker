import { cn } from "@/lib/utils";

interface LegendEntry {
  key: string;
  label: string;
  detail: string;
  swatchClass: string;
  symbol: string;
}

/**
 * FR-04 accessible phase & calendar legend.
 * Every category is distinguished by pattern/outline, text label, AND colour.
 */
const LEGEND_ENTRIES: readonly LegendEntry[] = [
  {
    key: "recorded",
    label: "Recorded menstruation",
    detail: "Confirmed dates",
    swatchClass: "bg-deep-love border border-deep-love",
    symbol: "R",
  },
  {
    key: "predicted",
    label: "Estimated menstruation",
    detail: "Dashed range",
    swatchClass: "bg-surface border-2 border-dashed border-rose-bloom luvia-pattern-estimated",
    symbol: "E",
  },
  {
    key: "follicular",
    label: "Estimated follicular",
    detail: "Soft blush",
    swatchClass: "bg-soft-embrace border border-rose-bloom/50",
    symbol: "F",
  },
  {
    key: "ovulation",
    label: "Estimated ovulation",
    detail: "Personal approx. only",
    swatchClass: "bg-ovulation/80 border border-ink/40",
    symbol: "O",
  },
  {
    key: "luteal",
    label: "Estimated luteal",
    detail: "Lavender",
    swatchClass: "bg-luteal/75 border border-luteal",
    symbol: "L",
  },
  {
    key: "today",
    label: "Today / logged entry",
    detail: "High-contrast ring",
    swatchClass: "bg-surface border-2 border-ink",
    symbol: "•",
  },
] as const;

export function PhaseLegend({
  includeOvulation = true,
  className,
}: {
  /** Must be FALSE in Partner Mode (no fertility/ovulation disclosures). */
  includeOvulation?: boolean;
  className?: string;
}) {
  const entries = includeOvulation
    ? LEGEND_ENTRIES
    : LEGEND_ENTRIES.filter((entry) => entry.key !== "ovulation");

  return (
    <ul
      aria-label="Calendar phase legend"
      className={cn("grid grid-cols-1 sm:grid-cols-2 gap-2.5", className)}
    >
      {entries.map((entry) => (
        <li
          key={entry.key}
          className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[0.65rem] font-bold",
              entry.key === "recorded" ? "text-surface" : "text-ink",
              entry.swatchClass,
            )}
          >
            {entry.symbol}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-ink leading-tight">{entry.label}</span>
            <span className="block text-[0.7rem] text-ink-muted">{entry.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
