"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import {
  clearPostAuthNextCookie,
  setPostAuthNextCookie,
} from "@/lib/security/redirects";
import { cn } from "@/lib/utils";

/** Official multi-colour Google "G" mark. */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.18 7.18 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

export function GoogleSignInButton({
  nextPath,
  onError,
  disabled = false,
  className,
}: {
  /** Optional validated internal path preserved in a short-lived SameSite=Lax cookie. */
  nextPath?: string | null;
  onError?: (message: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [pending, setPending] = useState(false);

  async function handleGoogleSignIn() {
    if (pending || disabled) return;
    if (!isSupabaseConfigured()) {
      onError?.("Authentication is not configured in this environment.");
      return;
    }

    setPending(true);
    try {
      // Preserve an optional invite/destination strictly in a same-origin cookie
      // so neither Google nor OAuth query strings ever receive invitation tokens.
      if (nextPath) {
        setPostAuthNextCookie(nextPath);
      } else {
        clearPostAuthNextCookie();
      }

      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        clearPostAuthNextCookie();
        setPending(false);
        const raw = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
        if (raw.includes("provider") || raw.includes("unsupported")) {
          onError?.(
            "Google sign-in is not enabled yet in Supabase Authentication → Providers.",
          );
          return;
        }
        onError?.("Unable to start Google sign-in. Please try again.");
      }
      // On success, the browser navigates directly to Google OAuth.
    } catch {
      clearPostAuthNextCookie();
      setPending(false);
      onError?.("Unable to reach authentication service. Please try again.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleGoogleSignIn()}
      disabled={pending || disabled}
      className={cn(
        "inline-flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface px-5 py-3 min-h-12 text-sm font-semibold text-ink shadow-xs transition-colors hover:bg-soft-embrace/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-love disabled:pointer-events-none disabled:opacity-60 cursor-pointer",
        className,
      )}
    >
      {pending ? (
        <Loader2 className="h-5 w-5 animate-spin text-deep-love" aria-hidden="true" />
      ) : (
        <GoogleLogo />
      )}
      <span>{pending ? "Connecting to Google…" : "Continue with Google"}</span>
    </button>
  );
}

export function AuthDivider({ label = "or continue with email" }: { label?: string }) {
  return (
    <div className="relative flex items-center py-1" role="separator" aria-label={label}>
      <div className="flex-1 border-t border-border" />
      <span className="px-3 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-ink-muted">
        {label}
      </span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}
