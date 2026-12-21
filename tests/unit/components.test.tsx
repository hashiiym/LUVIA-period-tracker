import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CycleRing, PhaseBadge } from "@/components/cycle/cycle-ring";
import { PhaseLegend } from "@/components/calendar/phase-legend";
import { MedicalDisclaimer } from "@/components/wellness/cards";
import { BRAND } from "@/config/brand";

describe("Brand & domain UI components", () => {
  it("renders CycleRing learning state without fabricating a 28-day cycle", () => {
    render(
      <CycleRing
        cycleDay={null}
        estimatedLength={null}
        statusLabel="Learning your rhythm"
      />,
    );
    expect(screen.getByText("Learning")).toBeInTheDocument();
    expect(screen.queryByText(/28/)).not.toBeInTheDocument();
  });

  it("renders non-colour PhaseBadge label", () => {
    render(<PhaseBadge phase="follicular" isEstimate />);
    expect(screen.getByText("Follicular (est.)")).toBeInTheDocument();
  });

  it("excludes ovulation marker in partner-safe PhaseLegend", () => {
    render(<PhaseLegend includeOvulation={false} />);
    expect(screen.queryByText(/ovulation/i)).not.toBeInTheDocument();
    expect(screen.getByText("Recorded menstruation")).toBeInTheDocument();
  });

  it("renders exact PRD medical disclaimer", () => {
    render(<MedicalDisclaimer />);
    expect(screen.getByText(BRAND.medicalDisclaimer)).toBeInTheDocument();
  });
});
