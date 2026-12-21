/**
 * Safe internal redirect validation & auth error copy mapping.
 * Prevents open-redirect attacks (//evil.com, /\evil.com, external schemes)
 * and keeps OAuth/invite tokens out of logs and third-party URLs.
 */

export const POST_AUTH_NEXT_COOKIE = "luvia_post_auth_next";

const ALLOWED_INTERNAL_PREFIXES = [
  "/today",
  "/calendar",
  "/log",
  "/insights",
  "/care",
  "/together",
  "/settings",
  "/partner/today",
  "/partner/cycle",
  "/partner/care",
  "/partner/love",
  "/partner/settings",
  "/onboarding",
  "/reset-password",
] as const;

export function sanitizeInternalNextPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  if (/[\r\n\t\0]/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "https://luvia.local");
  } catch {
    return null;
  }
  if (parsed.origin !== "https://luvia.local") return null;

  const isAllowed = ALLOWED_INTERNAL_PREFIXES.some(
    (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`),
  );
  if (!isAllowed) return null;

  return `${parsed.pathname}${parsed.search}`;
}

export function isInvitePath(path: string | null | undefined): boolean {
  if (!path) return false;
  return path.startsWith("/together?invite=") || path.startsWith("/partner/settings?invite=");
}

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Google sign-in was cancelled. You can try again anytime.",
  provider_not_enabled:
    "Google sign-in is not enabled yet in Supabase Authentication settings.",
  auth_callback_failed:
    "We couldn't complete sign-in. Your link may have expired — please try again.",
  auth_unavailable:
    "Authentication is temporarily unavailable. Please try again in a moment.",
};

export function getAuthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return AUTH_ERROR_MESSAGES[code] ?? AUTH_ERROR_MESSAGES.auth_callback_failed ?? null;
}

export function setPostAuthNextCookie(rawPath: string | null | undefined): void {
  if (typeof document === "undefined") return;
  const safe = sanitizeInternalNextPath(rawPath);
  if (!safe) return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${POST_AUTH_NEXT_COOKIE}=${encodeURIComponent(safe)}; Path=/; Max-Age=600; SameSite=Lax${secure}`;
}

export function clearPostAuthNextCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${POST_AUTH_NEXT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
