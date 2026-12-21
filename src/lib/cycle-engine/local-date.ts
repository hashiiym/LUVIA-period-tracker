/**
 * Luvia V1.1 — Local Calendar Date Helper Stub (Phase 0)
 * Full deterministic cycle engine lands in Phase 1.
 * All cycle arithmetic MUST use local YYYY-MM-DD calendar days,
 * never elapsed UTC milliseconds.
 */

export function formatLocalDateParts(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function daysBetweenLocalDates(start: string, end: string): number {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) {
    throw new Error("Invalid local calendar date format; expected YYYY-MM-DD.");
  }
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86_400_000);
}
