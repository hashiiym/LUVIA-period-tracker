import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-tight",
  {
    variants: {
      variant: {
        default: "bg-soft-embrace/60 text-ink",
        burgundy: "bg-deep-love text-surface",
        outline: "border border-border bg-surface text-ink-muted",
        estimated:
          "border border-dashed border-rose-bloom bg-surface text-ink",
        luteal: "bg-luteal/35 text-ink",
        ovulation: "bg-ovulation/30 text-ink",
        wellness: "bg-wellness/30 text-ink",
        preview: "border border-deep-love/30 bg-soft-embrace/45 text-deep-love",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
