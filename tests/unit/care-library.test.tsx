import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CareClient } from "@/components/wellness/care-client";

describe("CareClient P1 article library & quotes", () => {
  it("filters educational articles by category and opens article reader with sources", () => {
    render(
      <CareClient
        authenticated={false}
        quotes={[{ id: "q1", title: "Gentle", body: "Be kind to yourself." }]}
        initialFavouriteIds={[]}
        articles={[
          {
            id: "a1",
            slug: "variability",
            title: "Understanding cycle variability",
            summary: "Why cycles vary.",
            content: "Cycles naturally shift from month to month.",
            category: "Menstrual health",
            sources: [{ name: "NHS", url: "https://www.nhs.uk/conditions/periods/" }],
            reviewer: "Editorial baseline",
            reviewed_at: "2026-12-21T00:00:00Z",
          },
          {
            id: "a2",
            slug: "hygiene",
            title: "Hygiene basics",
            summary: "Everyday comfort.",
            content: "Wash gently with warm water.",
            category: "Hygiene",
            sources: [],
            reviewer: null,
            reviewed_at: null,
          },
        ]}
      />,
    );

    expect(screen.getByText("Understanding cycle variability")).toBeInTheDocument();
    expect(screen.getByText("Hygiene basics")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hygiene" }));
    expect(screen.queryByText("Understanding cycle variability")).not.toBeInTheDocument();
    expect(screen.getByText("Hygiene basics")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    expect(screen.getByText("Wash gently with warm water.")).toBeInTheDocument();
  });
});
