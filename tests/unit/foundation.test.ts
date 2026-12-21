import { describe, expect, it } from "vitest";
import {
  createDefaultSharingPermissions,
  FORBIDDEN_PARTNER_FIELDS,
  projectPartnerSummary,
} from "@/features/sharing/permissions";
import {
  canTransitionConnection,
  isTerminalConnectionStatus,
  mayReadPartnerSummary,
} from "@/features/together/state-machine";
import {
  adultEligibilitySchema,
  localDateSchema,
  loveNoteBodySchema,
} from "@/lib/validation/schemas";
import { daysBetweenLocalDates } from "@/lib/cycle-engine/local-date";
import { isPrivateRoute } from "@/lib/security/headers";
import { SYNTHETIC_PARTNER_PREVIEW } from "@/lib/fixtures/synthetic-preview";
import { SHARING_SCOPES } from "@/types/domain";

describe("Sharing permissions (deny-by-default)", () => {
  it("initializes every sharing scope to false", () => {
    const perms = createDefaultSharingPermissions();
    for (const scope of SHARING_SCOPES) {
      expect(perms[scope]).toBe(false);
    }
  });

  it("strips all gated fields when all scopes are off", () => {
    const perms = createDefaultSharingPermissions();
    const projected = projectPartnerSummary(SYNTHETIC_PARTNER_PREVIEW, perms);
    expect(projected.currentPhase).toBeNull();
    expect(projected.upcomingPeriod).toBeNull();
    expect(projected.currentPeriod).toBeNull();
    expect(projected.moodToday).toBeNull();
    expect(projected.selectedSymptoms).toBeNull();
    expect(projected.careRequest).toBeNull();
    expect(projected.periodHistory).toBeNull();
    expect(projected.sharedWithPermission).toBe(true);
  });

  it("never exposes forbidden fertility or private-note fields in preview DTO", () => {
    const keys = Object.keys(SYNTHETIC_PARTNER_PREVIEW);
    for (const forbidden of FORBIDDEN_PARTNER_FIELDS) {
      expect(keys).not.toContain(forbidden);
    }
  });
});

describe("Couple Connect lifecycle state machine", () => {
  it("prevents reading partner summaries unless status is active", () => {
    expect(mayReadPartnerSummary("active")).toBe(true);
    expect(mayReadPartnerSummary("pending")).toBe(false);
    expect(mayReadPartnerSummary("awaiting_owner_approval")).toBe(false);
    expect(mayReadPartnerSummary("paused")).toBe(false);
    expect(mayReadPartnerSummary("disconnected")).toBe(false);
    expect(mayReadPartnerSummary("blocked")).toBe(false);
  });

  it("treats disconnected and blocked as terminal states", () => {
    expect(isTerminalConnectionStatus("disconnected")).toBe(true);
    expect(isTerminalConnectionStatus("blocked")).toBe(true);
    expect(canTransitionConnection("disconnected", "active")).toBe(false);
    expect(canTransitionConnection("blocked", "active")).toBe(false);
  });

  it("requires awaiting_owner_approval before active", () => {
    expect(canTransitionConnection("pending", "active")).toBe(false);
    expect(canTransitionConnection("pending", "awaiting_owner_approval")).toBe(true);
    expect(canTransitionConnection("awaiting_owner_approval", "active")).toBe(true);
    expect(canTransitionConnection("active", "paused")).toBe(true);
    expect(canTransitionConnection("paused", "active")).toBe(true);
  });
});

describe("Validation & local calendar dates", () => {
  it("validates real local YYYY-MM-DD dates and rejects invalid calendar dates", () => {
    expect(localDateSchema.safeParse("2026-12-21").success).toBe(true);
    expect(localDateSchema.safeParse("2024-02-29").success).toBe(true); // leap day
    expect(localDateSchema.safeParse("2025-02-29").success).toBe(false);
    expect(localDateSchema.safeParse("2026-13-01").success).toBe(false);
    expect(localDateSchema.safeParse("21-12-2026").success).toBe(false);
  });

  it("computes local calendar day differences accurately across month/year/leap transitions", () => {
    expect(daysBetweenLocalDates("2024-02-28", "2024-03-01")).toBe(2);
    expect(daysBetweenLocalDates("2025-12-30", "2026-01-02")).toBe(3);
  });

  it("enforces adult eligibility and privacy acknowledgement", () => {
    expect(
      adultEligibilitySchema.safeParse({
        adultEligible: true,
        privacyAcknowledged: true,
      }).success,
    ).toBe(true);
    expect(
      adultEligibilitySchema.safeParse({
        adultEligible: false,
        privacyAcknowledged: true,
      }).success,
    ).toBe(false);
  });

  it("limits Love Notes to 1..500 trimmed characters", () => {
    expect(loveNoteBodySchema.safeParse("Thinking of you today.").success).toBe(true);
    expect(loveNoteBodySchema.safeParse("   ").success).toBe(false);
    expect(loveNoteBodySchema.safeParse("a".repeat(501)).success).toBe(false);
  });
});

describe("Route privacy classification", () => {
  it("marks personal, partner, onboarding, and api routes private (no-store)", () => {
    expect(isPrivateRoute("/today")).toBe(true);
    expect(isPrivateRoute("/partner/today")).toBe(true);
    expect(isPrivateRoute("/together")).toBe(true);
    expect(isPrivateRoute("/api/health")).toBe(true);
    expect(isPrivateRoute("/")).toBe(false);
  });
});
