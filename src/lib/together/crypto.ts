/**
 * SERVER-ONLY Cryptographic Invite Token & Code Helpers
 * Uses INVITE_TOKEN_PEPPER + HMAC-SHA256. NEVER import in client components.
 */

import crypto from "node:crypto";
import { getServerOnlySecret } from "@/config/env";

// Unambiguous Crockford-like alphabet (no 0/O/1/I)
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function getPepper(): string {
  if (typeof window !== "undefined") {
    throw new Error("Security violation: invite pepper cannot run in browser.");
  }
  return getServerOnlySecret("INVITE_TOKEN_PEPPER");
}

export function normalizeConnectionCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function formatConnectionCode(normalized: string): string {
  if (normalized.length <= 4) return normalized;
  return `${normalized.slice(0, 4)}-${normalized.slice(4, 8)}`;
}

/**
 * Generates a high-entropy link token (32 random bytes base64url)
 * and a random 8-character human connection code (`XXXX-XXXX`).
 */
export function generateInviteSecrets(): {
  linkToken: string;
  linkTokenHash: string;
  displayCode: string;
  codeHash: string;
} {
  const linkToken = crypto.randomBytes(32).toString("base64url");
  const bytes = crypto.randomBytes(8);
  let rawCode = "";
  for (let i = 0; i < 8; i++) {
    const idx = (bytes[i] ?? 0) % CODE_ALPHABET.length;
    rawCode += CODE_ALPHABET[idx];
  }
  return {
    linkToken,
    linkTokenHash: hmacHashSecret(linkToken),
    displayCode: formatConnectionCode(rawCode),
    codeHash: hmacHashSecret(rawCode),
  };
}

export function hmacHashSecret(value: string): string {
  const pepper = getPepper();
  return crypto.createHmac("sha256", pepper).update(value).digest("hex");
}

export function constantTimeHexEqual(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
