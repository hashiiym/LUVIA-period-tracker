import { describe, expect, it } from "vitest";
import {
  classifyCalendarDay,
  computePrediction,
  PREDICTION_MODEL_VERSION,
} from "@/lib/cycle-engine";
import { addLocalDays, daysBetweenLocalDates, todayInTimezone } from "@/lib/cycle-engine/local-date";
import { createPeriodSchema, onboardingSubmitSchema } from "@/features/periods/schemas";

describe("Deterministic prediction engine (PRD §4)", () => {
  it("matches the exact PRD §4.1 worked example (Sep 5, Oct 3, Nov 1, Nov 30)", () => {
    const result = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-09-05", endDate: "2026-09-09" },
        { id: "2", startDate: "2026-10-03", endDate: "2026-10-07" },
        { id: "3", startDate: "2026-11-01", endDate: "2026-11-05" },
        { id: "4", startDate: "2026-11-30", endDate: "2026-12-04" },
      ],
      today: "2026-12-10",
    });

    expect(result.modelVersion).toBe(PREDICTION_MODEL_VERSION);
    expect(result.eligibleIntervals).toEqual([28, 29, 29]);
    expect(result.estimatedCycleLength).toBe(29);
    expect(result.uncertaintyMarginDays).toBe(2);
    expect(result.expectedStartDate).toBe("2026-12-29");
    expect(result.earliestStartDate).toBe("2026-12-27");
    expect(result.latestStartDate).toBe("2026-12-31");
    expect(result.latestConfirmedStartDate).toBe("2026-11-30");
    expect(result.cycleDay).toBe(11);
    expect(result.estimatedPeriodDuration).toBe(5);
    expect(result.availabilityStatus).toBe("upcoming");
  });

  it("shows honest learning state with zero history (never fabricates 28 days)", () => {
    const result = computePrediction({ episodes: [], today: "2026-12-21" });
    expect(result.availabilityStatus).toBe("insufficient_data");
    expect(result.dataSufficiency).toBe("none");
    expect(result.cycleDay).toBeNull();
    expect(result.estimatedCycleLength).toBeNull();
    expect(result.expectedStartDate).toBeNull();
  });

  it("uses provisional user baseline with >=5 day margin only when confirmed start exists", () => {
    const withoutStart = computePrediction({
      episodes: [],
      today: "2026-12-21",
      usualCycleLength: 30,
    });
    expect(withoutStart.expectedStartDate).toBeNull();

    const withStart = computePrediction({
      episodes: [{ id: "1", startDate: "2026-12-01", endDate: "2026-12-05" }],
      today: "2026-12-10",
      usualCycleLength: 30,
    });
    expect(withStart.dataSufficiency).toBe("provisional_user_baseline");
    expect(withStart.uncertaintyMarginDays).toBe(5);
    expect(withStart.expectedStartDate).toBe("2026-12-31");
    expect(withStart.earliestStartDate).toBe("2026-12-26");
    expect(withStart.latestStartDate).toBe("2027-01-05");
  });

  it("enforces uncertainty rules for 1 and 2 eligible intervals", () => {
    const oneInterval = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-10-01", endDate: "2026-10-05" },
        { id: "2", startDate: "2026-10-31", endDate: "2026-11-04" },
      ],
      today: "2026-11-10",
    });
    expect(oneInterval.dataSufficiency).toBe("one_interval");
    expect(oneInterval.uncertaintyMarginDays).toBe(5);

    const twoIntervals = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-09-01", endDate: "2026-09-05" },
        { id: "2", startDate: "2026-10-01", endDate: "2026-10-05" },
        { id: "3", startDate: "2026-11-10", endDate: "2026-11-14" },
      ],
      today: "2026-11-20",
    });
    expect(twoIntervals.dataSufficiency).toBe("two_intervals");
    expect(twoIntervals.uncertaintyMarginDays).toBeGreaterThanOrEqual(5);
  });

  it("handles overdue periods without auto-creating a new cycle", () => {
    const result = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-08-01", endDate: "2026-08-05" },
        { id: "2", startDate: "2026-08-29", endDate: "2026-09-02" },
      ],
      today: "2026-10-15",
    });
    expect(result.availabilityStatus).toBe("overdue");
    expect(result.cycleDay).toBe(48);
    expect(result.expectedStartDate).toBe("2026-09-26");
  });

  it("suppresses forecasts when paused and keeps cycle day", () => {
    const result = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-10-01", endDate: "2026-10-05" },
        { id: "2", startDate: "2026-10-29", endDate: "2026-11-02" },
      ],
      today: "2026-11-10",
      predictionMode: "paused",
    });
    expect(result.availabilityStatus).toBe("paused");
    expect(result.expectedStartDate).toBeNull();
    expect(result.optionalOvulationDate).toBeNull();
    expect(result.cycleDay).toBe(13);
  });

  it("flags unusual gaps without discarding history and suppresses ovulation estimates", () => {
    const result = computePrediction({
      episodes: [
        { id: "1", startDate: "2026-01-01", endDate: "2026-01-05" },
        { id: "2", startDate: "2026-04-01", endDate: "2026-04-05" }, // 90d gap
        { id: "3", startDate: "2026-04-29", endDate: "2026-05-03" },
        { id: "4", startDate: "2026-05-27", endDate: "2026-05-31" },
        { id: "5", startDate: "2026-06-24", endDate: "2026-06-28" },
      ],
      today: "2026-07-05",
      showFertilityEstimates: true,
    });
    expect(result.flaggedGaps.length).toBe(1);
    expect(result.flaggedGaps[0]?.reason).toBe("possible_gap");
    expect(result.optionalOvulationDate).toBeNull();
  });

  it("computes personal-only ovulation estimate only when opted in & eligible", () => {
    const episodes = [
      { id: "1", startDate: "2026-09-05", endDate: "2026-09-09" },
      { id: "2", startDate: "2026-10-03", endDate: "2026-10-07" },
      { id: "3", startDate: "2026-11-01", endDate: "2026-11-05" },
      { id: "4", startDate: "2026-11-30", endDate: "2026-12-04" },
    ];
    const hidden = computePrediction({
      episodes,
      today: "2026-12-10",
      showFertilityEstimates: false,
    });
    expect(hidden.optionalOvulationDate).toBeNull();

    const shown = computePrediction({
      episodes,
      today: "2026-12-10",
      showFertilityEstimates: true,
    });
    expect(shown.optionalOvulationDate).toBe("2026-12-15");
    expect(shown.fertileWindowStart).toBe("2026-12-10");
    expect(shown.fertileWindowEnd).toBe("2026-12-16");

    // Calendar classification check
    expect(classifyCalendarDay("2026-12-01", episodes, shown, true)).toBe("recorded_menstruation");
    expect(classifyCalendarDay("2026-12-15", episodes, shown, true)).toBe("estimated_ovulation");
    expect(classifyCalendarDay("2026-12-29", episodes, shown, true)).toBe("estimated_menstruation");
    // Beyond next estimated cycle -> no estimate!
    expect(classifyCalendarDay("2027-01-25", episodes, shown, true)).toBe("none");
  });

  it("handles leap days and timezone-safe date math", () => {
    expect(addLocalDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addLocalDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(daysBetweenLocalDates("2026-12-31", "2027-01-01")).toBe(1);
    expect(todayInTimezone("Asia/Kolkata", new Date("2026-12-21T20:00:00Z"))).toBe("2026-12-22");
  });

  it("validates period and onboarding schemas strictly", () => {
    expect(
      createPeriodSchema.safeParse({ startDate: "2026-12-10", endDate: "2026-12-05" }).success,
    ).toBe(false);
    expect(
      onboardingSubmitSchema.safeParse({
        role: "partner",
        adultEligible: true,
        privacyAcknowledged: true,
        timezone: "UTC",
      }).success,
    ).toBe(true);
  });
});
