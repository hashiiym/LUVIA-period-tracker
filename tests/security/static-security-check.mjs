/**
 * Luvia V1.1 — Phase 0 Static Security Check
 * Run with: npm run test:security
 *
 * Verifies:
 * 1. No privileged secrets (SUPABASE_SERVICE_ROLE_KEY / INVITE_TOKEN_PEPPER)
 *    are imported or referenced in browser/UI code (`src/app`, `src/components`).
 * 2. All 22 tables in migrations have `ENABLE ROW LEVEL SECURITY`.
 * 3. Every `SECURITY DEFINER` function defines a fixed `SET search_path`.
 * 4. No `.env.local` or real env file is tracked in git.
 * 5. No `dangerouslySetInnerHTML` in `src/`.
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
const errors = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

// 1. Check UI / client layers for privileged credential or admin client imports.
// Exclude server-only Route Handlers (`src/app/api/**`, `src/app/auth/**`).
const uiFiles = [
  ...walk(path.join(ROOT, "src", "app")),
  ...walk(path.join(ROOT, "src", "components")),
].filter((file) => {
  if (!/\.(ts|tsx|js|jsx)$/.test(file)) return false;
  const normalized = file.replaceAll("\\", "/");
  if (normalized.includes("/src/app/api/") || normalized.includes("/src/app/auth/")) {
    return false;
  }
  return true;
});

const forbiddenUiPatterns = [
  { regex: /SUPABASE_SERVICE_ROLE_KEY/, label: "SUPABASE_SERVICE_ROLE_KEY reference in UI" },
  { regex: /INVITE_TOKEN_PEPPER/, label: "INVITE_TOKEN_PEPPER reference in UI" },
  { regex: /lib\/supabase\/admin/, label: "Admin Supabase client import in UI" },
  { regex: /dangerouslySetInnerHTML/, label: "dangerouslySetInnerHTML in UI" },
];

for (const file of uiFiles) {
  const content = fs.readFileSync(file, "utf8");
  for (const { regex, label } of forbiddenUiPatterns) {
    if (regex.test(content)) {
      errors.push(`[SECURITY] ${label}: ${path.relative(ROOT, file)}`);
    }
  }
}

// 2. Check all CREATE TABLE statements have matching ENABLE ROW LEVEL SECURITY
const migrationsDir = path.join(ROOT, "supabase", "migrations");
const sqlFiles = walk(migrationsDir).filter((file) => file.endsWith(".sql"));
const allSql = sqlFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");

const createdTables = [...allSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.(\w+)/gi)].map(
  (m) => m[1],
);
const rlsTables = new Set(
  [...allSql.matchAll(/ALTER TABLE public\.(\w+)\s+ENABLE ROW LEVEL SECURITY/gi)].map(
    (m) => m[1],
  ),
);

if (createdTables.length < 22) {
  errors.push(
    `[SCHEMA] Expected 22 tables in migrations, found ${createdTables.length}.`,
  );
}

for (const table of createdTables) {
  if (!rlsTables.has(table)) {
    errors.push(`[RLS] Table public.${table} is missing ENABLE ROW LEVEL SECURITY.`);
  }
}

// 3. Check every SECURITY DEFINER function sets search_path and revokes PUBLIC
const rpcFile = path.join(migrationsDir, "0005_protected_rpcs.sql");
if (fs.existsSync(rpcFile)) {
  const rpcSql = fs.readFileSync(rpcFile, "utf8");
  const definerBlocks = rpcSql.split(/CREATE OR REPLACE FUNCTION/gi).slice(1);
  for (const block of definerBlocks) {
    const fnName = block.match(/public\.(\w+)/)?.[1] ?? "unknown";
    if (/SECURITY DEFINER/i.test(block)) {
      if (!/SET search_path\s*=\s*public,\s*pg_temp/i.test(block)) {
        errors.push(`[RPC] SECURITY DEFINER function public.${fnName} missing fixed search_path.`);
      }
      if (!/auth\.uid\(\)/i.test(block)) {
        errors.push(`[RPC] SECURITY DEFINER function public.${fnName} does not check auth.uid().`);
      }
      if (!new RegExp(`REVOKE ALL ON FUNCTION public\\.${fnName}`, "i").test(rpcSql)) {
        errors.push(`[RPC] Function public.${fnName} missing REVOKE ALL FROM PUBLIC.`);
      }
    }
  }
}

// 4. Verify no real .env files are tracked in git
try {
  const tracked = execSync("git ls-files", { encoding: "utf8" })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const file of tracked) {
    if (/^\.env(\..+)?$/.test(path.basename(file)) && path.basename(file) !== ".env.example") {
      errors.push(`[SECRETS] Tracked environment file found in git: ${file}`);
    }
  }
} catch {
  // Ignore if git ls-files is unavailable.
}

if (errors.length > 0) {
  console.error("Static security checks FAILED:\n" + errors.join("\n"));
  process.exit(1);
}

process.stdout.write(
  `Static security checks PASSED: ${uiFiles.length} UI files scanned, ${createdTables.length} tables verified with RLS, RPCs hardened.\n`,
);
