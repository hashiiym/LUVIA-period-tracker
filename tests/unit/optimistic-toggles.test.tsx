import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PermissionToggleRow } from "@/components/together/permission-toggle-row";
import { SHARING_SCOPE_METADATA } from "@/features/sharing/permissions";

describe("Optimistic PermissionToggleRow responsiveness & privacy labels", () => {
  it("dispatches toggle immediately with aria-checked and zero disabled lock", () => {
    const onToggle = vi.fn();

    render(
      <PermissionToggleRow
        scope="current_phase"
        meta={SHARING_SCOPE_METADATA.current_phase}
        enabled={false}
        pendingState={null}
        onToggle={onToggle}
      />,
    );

    const toggle = screen.getByRole("switch", {
      name: /Toggle Current estimated phase/i,
    });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    const start = performance.now();
    fireEvent.click(toggle);
    const elapsedMs = performance.now() - start;

    expect(onToggle).toHaveBeenCalledWith("current_phase", true);
    expect(elapsedMs).toBeLessThan(100);
  });

  it("shows explicit 'Saving…' when enabling and 'Revoking…' when disabling", () => {
    const { rerender } = render(
      <PermissionToggleRow
        scope="mood_today"
        meta={SHARING_SCOPE_METADATA.mood_today}
        enabled={true}
        pendingState="enabling"
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText("Saving…")).toBeInTheDocument();

    rerender(
      <PermissionToggleRow
        scope="mood_today"
        meta={SHARING_SCOPE_METADATA.mood_today}
        enabled={false}
        pendingState="revoking"
        onToggle={() => {}}
      />,
    );
    expect(screen.getByText("Revoking…")).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: /Toggle Explicitly shared mood/i }),
    ).toHaveAttribute("aria-busy", "true");
  });
});
