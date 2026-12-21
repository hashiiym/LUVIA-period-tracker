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
      version: "1.1.0",
    },
    {
      status: 200,
      headers: NO_STORE_HEADERS,
    },
  );
}
