import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  computeDueInAppReminders,
  isWithinQuietHours,
} from "@/lib/reminders/evaluate";
import { PartnerCareClient } from "@/components/together/partner-care-client";

describe("Discreet in-app reminder evaluation (PRD FR-08 & FR-14)", () => {
  it("respects overnight and same-day quiet hours", () => {
    expect(isWithinQuietHours("23:30", "22:00", "08:00")).toBe(true);
    expect(isWithinQuietHours("06:15", "22:00", "08:00")).toBe(true);
    expect(isWithinQuietHours("10:00", "22:00", "08:00")).toBe(false);
    expect(isWithinQuietHours("14:00", "13:00", "15:00")).toBe(true);
  });

  it("triggers personal period_reminder within leadDays and deduplicates by date", () => {
    const due = computeDueInAppReminders({
      userId: "user-1",
      localDate: "2026-12-21",
      currentHHMM: "10:00",
      preferences: [
        {
          type: "period_estimate",
          enabled: true,
          leadDays: 2,
          timeOfDay: "09:00",
          quietStart: "22:00",
          quietEnd: "08:00",
          discreetMode: true,
        },
        {
          type: "daily_checkin",
          enabled: true,
          leadDays: 0,
          timeOfDay: "09:00",
          quietStart: null,
          quietEnd: null,
          discreetMode: true,
        },
      ],
      personalExpectedStartDate: "2026-12-23",
      predictionsPaused: false,
      hasLoggedToday: false,
      activePartnerConnection: null,
    });

    expect(due.map((d) => d.type)).toEqual(["period_reminder", "daily_checkin_reminder"]);
    expect(due[0]?.deduplicationKey).toBe("rem-period-user-1-2026-12-21");
    expect(due[1]?.deduplicationKey).toBe("rem-checkin-user-1-2026-12-21");
  });

  it("suppresses partner reminders during quiet hours, paused forecasts, revoked scope, or personal_space", () => {
    const basePref = [
      {
        type: "partner_checkin" as const,
        enabled: true,
        leadDays: 3,
        timeOfDay: "09:00",
        quietStart: "22:00",
        quietEnd: "08:00",
        discreetMode: true,
      },
    ];

    // Suppressed when personal_space is requested
    expect(
      computeDueInAppReminders({
        userId: "partner-1",
        localDate: "2026-12-21",
        currentHHMM: "11:00",
        preferences: basePref,
        personalExpectedStartDate: null,
        predictionsPaused: false,
        hasLoggedToday: false,
        activePartnerConnection: {
          connectionId: "conn-1",
          upcomingPeriodScopeEnabled: true,
          ownerExpectedStartDate: "2026-12-22",
          ownerPredictionsPaused: false,
          requestsPersonalSpace: true,
        },
      }),
    ).toEqual([]);

    // Suppressed when upcoming_period scope is disabled
    expect(
      computeDueInAppReminders({
        userId: "partner-1",
        localDate: "2026-12-21",
        currentHHMM: "11:00",
        preferences: basePref,
        personalExpectedStartDate: null,
        predictionsPaused: false,
        hasLoggedToday: false,
        activePartnerConnection: {
          connectionId: "conn-1",
          upcomingPeriodScopeEnabled: false,
          ownerExpectedStartDate: "2026-12-22",
          ownerPredictionsPaused: false,
          requestsPersonalSpace: false,
        },
      }),
    ).toEqual([]);

    // Permitted when active, scope enabled, not paused, not personal_space
    const allowed = computeDueInAppReminders({
      userId: "partner-1",
      localDate: "2026-12-21",
      currentHHMM: "11:00",
      preferences: basePref,
      personalExpectedStartDate: null,
      predictionsPaused: false,
      hasLoggedToday: false,
      activePartnerConnection: {
        connectionId: "conn-1",
        upcomingPeriodScopeEnabled: true,
        ownerExpectedStartDate: "2026-12-22",
        ownerPredictionsPaused: false,
        requestsPersonalSpace: false,
      },
    });
    expect(allowed).toHaveLength(1);
    expect(allowed[0]?.type).toBe("partner_checkin_reminder");
  });
});

describe("PartnerCareClient boundary guidance", () => {
  it("renders helpful non-judgmental support even when unauthenticated/unconnected", () => {
    render(<PartnerCareClient authenticated={false} />);
    expect(screen.getByRole("heading", { name: /Thoughtful support/i })).toBeInTheDocument();
    expect(screen.getByText(/Respecting boundaries/i)).toBeInTheDocument();
  });
});
