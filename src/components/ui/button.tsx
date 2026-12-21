import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-colors min-h-11 min-w-11 px-5 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-love disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-deep-love text-surface hover:bg-deep-love-hover shadow-sm",
        secondary:
          "bg-surface text-ink border border-border hover:bg-soft-embrace/30",
        blush: "bg-soft-embrace/70 text-ink hover:bg-soft-embrace",
        ghost: "text-ink hover:bg-soft-embrace/25",
        outline:
          "border border-deep-love/35 text-deep-love bg-transparent hover:bg-deep-love/5",
        danger:
          "bg-[#9e1c33] text-surface hover:bg-[#7d1427]",
      },
      size: {
        default: "min-h-11 px-5 py-2.5 text-sm",
        sm: "min-h-11 px-3.5 py-2 text-xs",
        lg: "min-h-12 px-6 py-3 text-base",
        icon: "h-11 w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";
