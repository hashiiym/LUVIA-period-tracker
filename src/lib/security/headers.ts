/**
 * Luvia V1.1 — Client & HTTP Security Helpers (PRD §9 & FR-15)
 */

export const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
} as const;

export function applyNoStoreHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    headers.set(key, value);
  }
}

/**
 * Routes that contain authenticated, personal, or partner-scoped views.
 * Never cached by intermediaries, browsers, or service workers.
 */
const PRIVATE_ROUTE_PREFIXES = [
  "/today",
  "/calendar",
  "/log",
  "/insights",
  "/care",
  "/together",
  "/settings",
  "/partner",
  "/onboarding",
  "/api",
] as const;

export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Registered cache-clear hooks invoked on mode switch, logout, or revocation.
 * Ensures unrelated Personal/Partner state never bleeds across modes or accounts.
 */
type CacheClearListener = () => void;
const cacheClearListeners = new Set<CacheClearListener>();

export function registerCacheClearListener(listener: CacheClearListener): () => void {
  cacheClearListeners.add(listener);
  return () => {
    cacheClearListeners.delete(listener);
  };
}

export function clearPrivateClientCaches(): void {
  for (const listener of cacheClearListeners) {
    try {
      listener();
    } catch {
      // Never let a single cleanup hook block purging the remaining caches.
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem("luvia:preview-state");
      window.sessionStorage.removeItem("luvia:partner-summary");
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  }
}
