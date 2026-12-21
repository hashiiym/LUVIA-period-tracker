import { CircleDot, Droplet, Flower2, MoonStar, Sparkles } from "lucide-react";
import type { CyclePhase } from "@/types/domain";
import { cn } from "@/lib/utils";

interface PhaseConfig {
  label: string;
  icon: typeof Droplet;
  className: string;
  estimateNote: string;
}

const PHASE_CONFIG: Record<CyclePhase, PhaseConfig> = {
  menstrual: {
    label: "Menstruation",
    icon: Droplet,
    className: "bg-deep-love text-surface border border-deep-love",
    estimateNote: "Recorded / estimated",
  },
  follicular: {
    label: "Follicular",
    icon: Flower2,
    className: "bg-soft-embrace/65 text-ink border border-rose-bloom/40",
    estimateNote: "Estimated",
  },
  ovulation_estimate: {
    label: "Ovulation (est.)",
    icon: Sparkles,
    className: "bg-ovulation/30 text-ink border border-ovulation",
    estimateNote: "Approximation only",
  },
  luteal: {
    label: "Luteal",
    icon: MoonStar,
    className: "bg-luteal/35 text-ink border border-luteal",
    estimateNote: "Estimated",
  },
  unknown: {
    label: "Learning rhythm",
    icon: CircleDot,
    className: "bg-surface text-ink-muted border border-dashed border-border",
    estimateNote: "Insufficient data",
  },
};

export function PhaseBadge({
  phase,
  isEstimate = true,
  className,
}: {
  phase: CyclePhase;
  isEstimate?: boolean;
  className?: string;
}) {
  const cfg = PHASE_CONFIG[phase];
  const Icon = cfg.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        cfg.className,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {cfg.label}
        {isEstimate && phase !== "unknown" && phase !== "ovulation_estimate" ? " (est.)" : ""}
      </span>
    </span>
  );
}

/**
 * Accessible SVG cycle ring.
 * Never fabricates a cycle day or 28-day denominator when history is missing.
 */
export function CycleRing({
  cycleDay,
  estimatedLength,
  statusLabel,
  subLabel,
  className,
}: {
  cycleDay: number | null;
  estimatedLength: number | null;
  statusLabel: string;
  subLabel?: string;
  className?: string;
}) {
  const hasProgress =
    cycleDay !== null && estimatedLength !== null && estimatedLength > 0;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const ratio = hasProgress ? Math.min(1, Math.max(0.05, cycleDay / estimatedLength)) : 0;
  const strokeDashoffset = circumference * (1 - ratio);

  return (
    <div
      className={cn(
        "relative flex h-36 w-36 shrink-0 items-center justify-center",
        className,
      )}
      role="img"
      aria-label={
        hasProgress
          ? `Cycle day ${cycleDay} of approximately ${estimatedLength} days. ${statusLabel}.`
          : `${statusLabel}. No cycle estimate yet.`
      }
    >
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#EEDFE3"
          strokeWidth="10"
        />
        {hasProgress ? (
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#850E35"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        ) : (
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#EE6983"
            strokeWidth="6"
            strokeDasharray="6 8"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        {cycleDay !== null ? (
          <span className="tabular-nums text-2xl font-bold text-deep-love leading-none">
            Day {cycleDay}
          </span>
        ) : (
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-deep-love">
            Learning
          </span>
        )}
        <span className="mt-1 text-[0.7rem] font-medium text-ink-muted leading-tight">
          {subLabel ?? statusLabel}
        </span>
      </div>
    </div>
  );
}
