import { describe, expect, it } from "vitest";
import { getSuggestedMessages } from "@/lib/together/suggestions";
import { normalizeConnectionCode, formatConnectionCode } from "@/lib/together/crypto";
import { createDefaultSharingPermissions, projectPartnerSummary } from "@/features/sharing/permissions";
import { SYNTHETIC_PARTNER_PREVIEW } from "@/lib/fixtures/synthetic-preview";
import { SHARING_SCOPES } from "@/types/domain";

describe("Couple Connect suggestions & code helpers", () => {
  it("prioritizes personal_space above all other suggestions", () => {
    const suggestions = getSuggestedMessages({
      careSelections: ["quality_time", "personal_space"],
      sharedMood: "tired",
      permittedPhase: "menstrual",
    });
    expect(suggestions[0]?.id).toBe("care-space");
  });

  it("uses mood suggestion before phase suggestion when no care request exists", () => {
    const suggestions = getSuggestedMessages({
      sharedMood: "tired",
      permittedPhase: "menstrual",
    });
    expect(suggestions[0]?.id).toBe("mood-tired");
    expect(suggestions.some((s) => s.id === "phase-menstrual")).toBe(true);
  });

  it("falls back to neutral messages when nothing is shared", () => {
    const suggestions = getSuggestedMessages({});
    expect(suggestions.length).toBeGreaterThanOrEqual(3);
    expect(suggestions[0]?.category).toBe("general");
  });

  it("normalizes and formats 8-character connection codes cleanly", () => {
    expect(normalizeConnectionCode("ab34-cd56")).toBe("AB34CD56");
    expect(formatConnectionCode("AB34CD56")).toBe("AB34-CD56");
  });

  it("defaults all 9 granular scopes to false and strips cycleDay/calendarSummary", () => {
    expect(SHARING_SCOPES.length).toBe(9);
    const perms = createDefaultSharingPermissions();
    for (const scope of SHARING_SCOPES) {
      expect(perms[scope]).toBe(false);
    }
    const projected = projectPartnerSummary(
      {
        ...SYNTHETIC_PARTNER_PREVIEW,
        cycleDay: { shared: true, day: 12, updatedAt: "2026-12-21T00:00:00Z" },
        calendarSummary: {
          shared: true,
          recentRanges: [{ startDate: "2026-12-01", endDate: "2026-12-05" }],
          estimatedWindow: null,
          updatedAt: "2026-12-21T00:00:00Z",
        },
      },
      perms,
    );
    expect(projected.cycleDay).toBeNull();
    expect(projected.calendarSummary).toBeNull();
    expect(projected.currentPhase).toBeNull();
  });
});
