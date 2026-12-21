import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DailyLogClient } from "@/components/wellness/daily-log-client";
import { HydrationArt, PhaseArt } from "@/components/wellness/wellness-visuals";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        logs: [
          {
            log_date: "2026-12-19",
            mood: "sad",
            water_ml: 500,
            sleep_minutes: 460,
            sleep_quality: 4,
            symptom_status: "not_logged",
            symptom_ids: [],
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <DailyLogClient
        authenticated
        today="2026-12-21"
        initialLog={null}
        symptoms={[]}
        canShareMood
        canShareSymptoms={false}
      />,
    );
    fireEvent.change(screen.getByLabelText("Local date"), {
      target: { value: "2026-12-19" },
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Sad$/ })).toHaveAttribute("aria-pressed", "true"),
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/logs?date=2026-12-19", { cache: "no-store" });
    expect(screen.queryByRole("button", { name: "Share mood" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Sleep quality/i)).toHaveValue(4);
    expect(screen.getByLabelText(/Sleep \(hours\)/i)).toHaveValue(7.67);
    fireEvent.click(screen.getByRole("button", { name: "+ 250 ml" }));
    expect(screen.getByText("750 ml")).toBeInTheDocument();
  });

  it("validates quick-add hydration amounts (150/250 ml) cleanly on form save", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ log: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <DailyLogClient
        authenticated
        today="2026-12-21"
        initialLog={null}
        symptoms={[]}
        canShareMood={false}
        canShareSymptoms={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ 150 ml" }));
    fireEvent.click(screen.getByRole("button", { name: "+ 250 ml" }));
    fireEvent.change(screen.getByLabelText(/Sleep quality/i), { target: { value: "5" } });

    const waterInput = screen.getByLabelText(/Water \(ml\)/i) as HTMLInputElement;
    expect(waterInput.value).toBe("400");
    expect(waterInput.checkValidity()).toBe(true);

    // Also test 150 ml alone (previously failed HTML5 step="100" checkValidity!)
    fireEvent.change(waterInput, { target: { value: "150" } });
    expect(waterInput.checkValidity()).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Save daily log/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/logs",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"waterMl":150'),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/logs",
      expect.objectContaining({
        body: expect.stringContaining('"sleepQuality":5'),
      }),
    );
  });

  it("prompts before discarding unsaved edits on date change and keeps edits if cancelled", () => {
    const confirmMock = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirmMock);

    render(
      <DailyLogClient
        authenticated
        today="2026-12-21"
        initialLog={null}
        symptoms={[]}
        canShareMood={false}
        canShareSymptoms={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Calm$/ }));
    fireEvent.change(screen.getByLabelText("Local date"), {
      target: { value: "2026-12-20" },
    });

    expect(confirmMock).toHaveBeenCalled();
    expect(screen.getByLabelText("Local date")).toHaveValue("2026-12-21");
    expect(screen.getByRole("button", { name: /^Calm$/ })).toHaveAttribute("aria-pressed", "true");
  });
});
