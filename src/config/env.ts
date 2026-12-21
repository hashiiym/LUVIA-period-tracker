import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().default(""),
  NEXT_PUBLIC_APP_ENV: z
    .enum(["development", "preview", "production", "test"])
    .default("development"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/**
 * Safe accessor for browser-facing environment variables.
 * Never reads or returns privileged server-only credentials.
 */
export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV || "development",
  });
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !env.NEXT_PUBLIC_SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
      !env.NEXT_PUBLIC_SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY"),
  );
}

/**
 * Server-only credential reader.
 * Hard-fails if ever invoked in a browser environment.
 */
export function getServerOnlySecret(name: "SUPABASE_SERVICE_ROLE_KEY" | "INVITE_TOKEN_PEPPER"): string {
  if (typeof window !== "undefined") {
    throw new Error(`Security violation: attempted to read server-only secret "${name}" in the browser.`);
  }
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required server-only environment variable: ${name}`);
  }
  return value;
}
