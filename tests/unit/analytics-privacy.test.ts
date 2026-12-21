import { describe, expect, it } from "vitest";
import { computeInsightsReport } from "@/lib/analytics";
import { buildCsv, escapeCsvCell } from "@/lib/privacy/csv";

describe("Insights deterministic analytics (PRD FR-06)", () => {
  it("computes cycle length, bleeding duration, shortest/longest, and variability accurately", () => {
    const report = computeInsightsReport(
      [
        { id: "1", startDate: "2026-09-05", endDate: "2026-09-09" }, // 5d
        { id: "2", startDate: "2026-10-03", endDate: "2026-10-06" }, // 28d cycle, 4d
        { id: "3", startDate: "2026-11-01", endDate: "2026-11-05" }, // 29d cycle, 5d
        { id: "4", startDate: "2026-11-30", endDate: "2026-12-04" }, // 29d cycle, 5d
      ],
      [],
      "all",
      "2026-12-21",
    );

    expect(report.completedCycleCount).toBe(3);
    expect(report.shortestCycle).toBe(28);
    expect(report.longestCycle).toBe(29);
    expect(report.averageCycleLength).toBe(28.7);
    expect(report.averagePeriodDuration).toBe(4.8);
    expect(report.cycleVariabilityDays).toBe(0.6);
  });

  it("never counts missing or not_logged days as symptom-free", () => {
    const report = computeInsightsReport(
      [],
      [
        {
          logDate: "2026-12-10",
          mood: "calm",
          pain: 2,
          energy: 4,
          sleepMinutes: 450,
          symptomStatus: "logged",
          symptomNames: ["Cramps"],
        },
        {
          logDate: "2026-12-11",
          mood: "happy",
          pain: null,
          energy: null,
          sleepMinutes: null,
          symptomStatus: "not_logged",
          symptomNames: [],
        },
        {
          logDate: "2026-12-12",
          mood: null,
          pain: null,
          energy: null,
          sleepMinutes: null,
          symptomStatus: "none",
          symptomNames: [],
        },
      ],
      "30d",
      "2026-12-21",
    );

    // Denominator is 2 (logged + none), NOT 3!
    expect(report.symptomLoggedDayCount).toBe(2);
    expect(report.symptomFrequencies[0]).toEqual({
      label: "Cramps",
      count: 1,
      percentageOfLoggedDays: 50,
    });
    expect(report.sleepHoursTrend.average).toBe(7.5);
  });

  it("returns honest empty averages when no history exists", () => {
    const report = computeInsightsReport([], [], "all", "2026-12-21");
    expect(report.averageCycleLength).toBeNull();
    expect(report.averagePeriodDuration).toBeNull();
    expect(report.shortestCycle).toBeNull();
    expect(report.longestCycle).toBeNull();
    expect(report.cycleVariabilityDays).toBeNull();
  });
});

describe("Privacy CSV export safety", () => {
  it("neutralizes spreadsheet formula injection prefixes and escapes quotes", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+1+2")).toBe("'+1+2");
    expect(escapeCsvCell('hello "world"')).toBe('"hello ""world"""');
    const csv = buildCsv(["date", "note"], [["2026-12-21", "@cmd"]]);
    expect(csv).toBe("date,note\r\n2026-12-21,'@cmd");
  });
});
