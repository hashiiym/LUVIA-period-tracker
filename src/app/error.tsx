"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";

export default function GlobalError({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Intentionally avoid logging sensitive state or health values to consoles/external tools.
  }, [_error]);

  return (
    <main
      id="main-content"
      className="min-h-svh flex items-center justify-center px-4 py-12 bg-warm-care"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-8 text-center shadow-sm">
        <LuviaWordmark className="justify-center mb-4" />
        <h1 className="font-serif text-3xl text-ink mb-2">Something went wrong</h1>
        <p className="text-sm text-ink-muted mb-6">
          We hit an unexpected issue displaying this screen. No private information has been shared.
        </p>
        <Button onClick={reset} className="w-full">
          Try again
        </Button>
      </div>
    </main>
  );
}
