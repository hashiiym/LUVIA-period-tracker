import { NextResponse } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/security/headers";

/**
 * Minimal non-sensitive liveness check.
 * Exposes zero secrets, environment values, or database records.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "luvia-pwa",
      phase: "0-foundation",
    },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    },
  );
}
