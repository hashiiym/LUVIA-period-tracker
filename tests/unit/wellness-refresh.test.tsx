import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DailyLogClient } from "@/components/wellness/daily-log-client";
import { HydrationArt, PhaseArt } from "@/components/wellness/wellness-visuals";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => { vi.unstubAllGlobals(); });

describe("Expressive wellness controls", () => {
  it("keeps the logged water amount distinct from a health recommendation", () => {
    const { rerender } = render(<HydrationArt amount={null} />);
    expect(screen.getByText("Not logged")).toBeInTheDocument();
    rerender(<HydrationArt amount={250} />);
    expect(screen.getByText("250 ml")).toBeInTheDocument();
    expect(screen.getByText(/not a recommended daily goal/i)).toBeInTheDocument();
  });

  it("labels ovulation as an estimate", () => {
    render(<PhaseArt phase="ovulation_estimate" isEstimate />);
    expect(screen.getByText("Estimated phase")).toBeInTheDocument();
    expect(screen.getByText(/not a confirmation of ovulation or fertility/i)).toBeInTheDocument();
  });

  it("loads historical values instead of carrying today's draft into another date", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({
      logs: [{ log_date: "2026-12-19", mood: "sad", water_ml: 500, symptom_status: "not_logged", symptom_ids: [] }],
    }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<DailyLogClient authenticated today="2026-12-21" initialLog={null}
      symptoms={[]} canShareMood canShareSymptoms={false} />);
    fireEvent.change(screen.getByLabelText("Local date"), { target: { value: "2026-12-19" } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Sad", exact: true })).toHaveAttribute("aria-pressed", "true"));
    expect(fetchMock).toHaveBeenCalledWith("/api/logs?date=2026-12-19", { cache: "no-store" });
    expect(screen.queryByRole("button", { name: "Share mood" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ 250 ml" }));
    expect(screen.getByText("750 ml")).toBeInTheDocument();
  });
});
