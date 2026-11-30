import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
vi.mock("./review-actions", () => ({
  savePersonReview: vi.fn(async () => ({})),
  deletePersonReview: vi.fn(async () => ({})),
}));
import { PersonReviewForm } from "./PersonReviewForm";

describe("person review rating", () => {
  it("keeps zero distinct when navigating and selecting ratings", async () => {
    const user = userEvent.setup();
    render(
      <PersonReviewForm locale="en" personId={1} works={[]} review={null} />,
    );
    const zero = screen.getByRole("radio", { name: "0/10" });
    const seven = screen.getByRole("radio", { name: "7/10" });
    await user.click(seven);
    expect(seven).toBeChecked();
    expect(zero).toHaveAttribute("value", "0");
    await user.click(zero);
    expect(zero).toBeChecked();
    expect(new FormData(zero.closest("form")!).get("rating")).toBe("0");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "1/10" })).toBeChecked();
    await user.click(seven);
    expect(new FormData(seven.closest("form")!).get("rating")).toBe("7");
  });
});
