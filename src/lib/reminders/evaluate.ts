/**
 * Luvia V1.1 — Discreet In-App Reminder Evaluator (PRD FR-08 & FR-14)
 *
 * Security & privacy invariants:
 * - Zero names, moods, period dates, or phases in notification records.
 * - Respects quiet hours (including overnight windows like 22:00–08:00).
 * - Uses deterministic deduplication keys so notices are never duplicated.
 * - Partner reminders strictly require active connection + enabled `upcoming_period`
 *   scope + absence of an active `personal_space` care request.
 */

import { daysBetweenLocalDates } from "@/lib/cycle-engine/local-date";

export type ReminderType = "period_estimate" | "daily_checkin" | "partner_checkin";

export interface ReminderPreferenceInput {
  type: ReminderType;
  enabled: boolean;
  leadDays: number;
  timeOfDay: string;
  quietStart: string | null;
  quietEnd: string | null;
  discreetMode: boolean;
}

export interface DueReminderSpec {
  type: "period_reminder" | "daily_checkin_reminder" | "partner_checkin_reminder";
  deduplicationKey: string;
  connectionId: string | null;
}

function parseMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const match = /^(\d{2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function isWithinQuietHours(
  currentHHMM: string,
  quietStart: string | null,
  quietEnd: string | null,
): boolean {
  const curr = parseMinutes(currentHHMM);
  const start = parseMinutes(quietStart);
  const end = parseMinutes(quietEnd);
  if (curr === null || start === null || end === null || start === end) {
    return false;
  }
  if (start < end) {
    return curr >= start && curr < end;
  }
  // Overnight quiet hours (e.g., 22:00 -> 08:00)
  return curr >= start || curr < end;
}

export function currentHHMMInTimezone(
  timezone: string = "UTC",
  now: Date = new Date(),
): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const h = parts.find((p) => p.type === "hour")?.value ?? "00";
    const m = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${h === "24" ? "00" : h}:${m}`;
  } catch {
    return `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  }
}

export function computeDueInAppReminders(input: {
  userId: string;
  localDate: string;
  currentHHMM: string;
  preferences: readonly ReminderPreferenceInput[];
  personalExpectedStartDate: string | null;
  predictionsPaused: boolean;
  hasLoggedToday: boolean;
  activePartnerConnection: {
    connectionId: string;
    upcomingPeriodScopeEnabled: boolean;
    ownerExpectedStartDate: string | null;
    ownerPredictionsPaused: boolean;
    requestsPersonalSpace: boolean;
  } | null;
}): DueReminderSpec[] {
  const due: DueReminderSpec[] = [];

  for (const pref of input.preferences) {
    if (!pref.enabled) continue;
    if (isWithinQuietHours(input.currentHHMM, pref.quietStart, pref.quietEnd)) {
      continue;
    }

    const scheduledMins = parseMinutes(pref.timeOfDay) ?? 9 * 60;
    const currentMins = parseMinutes(input.currentHHMM) ?? 0;
    if (currentMins < scheduledMins) {
      continue;
    }

    if (pref.type === "period_estimate") {
      if (input.predictionsPaused || !input.personalExpectedStartDate) continue;
      const daysUntil = daysBetweenLocalDates(
        input.localDate,
        input.personalExpectedStartDate,
      );
      if (daysUntil >= 0 && daysUntil <= pref.leadDays) {
        due.push({
          type: "period_reminder",
          deduplicationKey: `rem-period-${input.userId}-${input.localDate}`,
          connectionId: null,
        });
      }
    } else if (pref.type === "daily_checkin") {
      if (!input.hasLoggedToday) {
        due.push({
          type: "daily_checkin_reminder",
          deduplicationKey: `rem-checkin-${input.userId}-${input.localDate}`,
          connectionId: null,
        });
      }
    } else if (pref.type === "partner_checkin") {
      const conn = input.activePartnerConnection;
      if (!conn || conn.requestsPersonalSpace) continue;
      if (conn.upcomingPeriodScopeEnabled && !conn.ownerPredictionsPaused && conn.ownerExpectedStartDate) {
        const daysUntil = daysBetweenLocalDates(
          input.localDate,
          conn.ownerExpectedStartDate,
        );
        if (daysUntil >= 0 && daysUntil <= pref.leadDays) {
          due.push({
            type: "partner_checkin_reminder",
            deduplicationKey: `rem-partner-${conn.connectionId}-${input.userId}-${input.localDate}`,
            connectionId: conn.connectionId,
          });
        }
      }
    }
  }

  return due;
}
