"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import type { SharingScope } from "@/types/domain";
import type { ScopeMetadata } from "@/features/sharing/permissions";
import { cn } from "@/lib/utils";

export type PendingScopeState = "enabling" | "revoking" | null;

export const PermissionToggleRow = React.memo(function PermissionToggleRow({
  scope,
  meta,
  enabled,
  pendingState,
  onToggle,
}: {
  scope: SharingScope;
  meta: ScopeMetadata;
  enabled: boolean;
  pendingState: PendingScopeState;
  onToggle: (scope: SharingScope, nextEnabled: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-ink">
            {meta.label}
            {meta.requiresPerEntryConsent ? (
              <span className="ml-2 text-[0.7rem] font-medium text-ink-muted">
                (per-entry)
              </span>
            ) : null}
          </p>
          {pendingState ? (
            <span
              role="status"
              aria-live="polite"
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold",
                pendingState === "revoking"
                  ? "bg-soft-embrace/60 text-deep-love"
                  : "bg-warm-care text-ink-muted border border-border",
              )}
            >
              <Loader2 className="h-2.5 w-2.5 animate-spin" aria-hidden="true" />
              {pendingState === "revoking" ? "Revoking…" : "Saving…"}
            </span>
          ) : null}
        </div>
        <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
          {meta.description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-busy={pendingState !== null}
        aria-label={`Toggle ${meta.label}`}
        onClick={() => onToggle(scope, !enabled)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer min-w-12 active:scale-95",
          enabled
            ? "bg-deep-love border-deep-love justify-end pr-0.5"
            : "bg-border border-border justify-start pl-0.5",
          pendingState === "revoking" ? "opacity-80" : "",
        )}
      >
        <span className="h-5 w-5 rounded-full bg-surface shadow-xs transition-transform duration-150" />
      </button>
    </li>
  );
});
