import * as React from "react";
import { AlertCircle, CheckCircle2, Info, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: "info" | "success" | "warning" | "offline";
  title?: string;
}

const TONE_MAP = {
  info: {
    icon: Info,
    styles: "border-border bg-soft-embrace/25 text-ink",
    iconColor: "text-deep-love",
  },
  success: {
    icon: CheckCircle2,
    styles: "border-wellness/50 bg-wellness/20 text-ink",
    iconColor: "text-ink",
  },
  warning: {
    icon: AlertCircle,
    styles: "border-rose-bloom/50 bg-soft-embrace/40 text-ink",
    iconColor: "text-deep-love",
  },
  offline: {
    icon: WifiOff,
    styles: "border-border bg-surface text-ink",
    iconColor: "text-ink-muted",
  },
} as const;

export function Alert({
  className,
  tone = "info",
  title,
  children,
  ...props
}: AlertProps) {
  const { icon: Icon, styles, iconColor } = TONE_MAP[tone];
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-relaxed",
        styles,
        className,
      )}
      {...props}
    >
      <Icon className={cn("h-4 w-4 shrink-0 mt-0.5", iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-ink mb-0.5">{title}</p> : null}
        <div className="text-ink-muted">{children}</div>
      </div>
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-border", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-soft-embrace/35", className)}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center",
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-soft-embrace/45 text-deep-love">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-ink mb-1">{title}</h3>
      <p className="max-w-sm text-sm text-ink-muted leading-relaxed mb-4">{description}</p>
      {action}
    </div>
  );
}
