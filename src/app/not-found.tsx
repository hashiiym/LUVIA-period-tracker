import Link from "next/link";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="min-h-svh flex items-center justify-center px-4 py-12 bg-warm-care"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-8 text-center shadow-sm">
        <LuviaWordmark className="justify-center mb-4" />
        <h1 className="font-serif text-3xl text-ink mb-2">Page not found</h1>
        <p className="text-sm text-ink-muted mb-6">
          This page does not exist or may have been moved. Your privacy and data remain unaffected.
        </p>
        <Link href="/" className={buttonVariants({ variant: "primary", className: "w-full" })}>
          Return home
        </Link>
      </div>
    </main>
  );
}
