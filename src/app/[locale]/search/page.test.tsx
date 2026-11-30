import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ search: vi.fn(), supabase: vi.fn() }));
vi.mock("@/integrations/tmdb", () => ({ searchTitles: mocks.search }));
vi.mock("@/integrations/supabase", () => ({ supabase: mocks.supabase }));
vi.mock("@/features/catalog/Cards", () => ({
  Card: ({ item }: { item: { title: string } }) => <div>{item.title}</div>,
}));
import SearchPage from "./page";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
async function show(query: {
  q?: string;
  kind?: string;
  type?: string;
  page?: string;
}) {
  render(
    await SearchPage({
      params: Promise.resolve({ locale: "en" }),
      searchParams: Promise.resolve(query),
    }),
  );
}
describe("catalog and profile search", () => {
  it("keeps the film filter and links to the next page", async () => {
    mocks.search.mockResolvedValue({
      items: [{ id: 1, media_type: "movie", title: "Arrival" }],
      hasNext: true,
    });
    await show({ q: "Arrival", type: "movie", page: "2" });
    expect(mocks.search).toHaveBeenCalledWith("en", "Arrival", "movie", 2);
    expect(screen.getByText("Arrival")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      expect.stringContaining("page=3"),
    );
  });
  it("shows an error instead of an empty state when the catalog fails", async () => {
    mocks.search.mockRejectedValue(new Error("unavailable"));
    await show({ q: "Arrival" });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "temporarily unavailable",
    );
    expect(screen.queryByText("No results found.")).not.toBeInTheDocument();
  });
  it("looks up profiles by name or handle and limits the page", async () => {
    const range = vi.fn().mockResolvedValue({
      data: [{ id: "1", handle: "ana", display_name: "Ana", avatar_url: null }],
      error: null,
    });
    const order = vi.fn().mockReturnValue({ range });
    const or = vi.fn().mockReturnValue({ order });
    const select = vi.fn().mockReturnValue({ or });
    mocks.supabase.mockResolvedValue({
      from: vi.fn().mockReturnValue({ select }),
    });
    await show({ q: "ana_s", kind: "profiles" });
    expect(or).toHaveBeenCalledWith(
      String.raw`display_name.ilike."%ana\\_s%",handle.ilike."%ana\\_s%"`,
    );
    expect(range).toHaveBeenCalledWith(0, 20);
    expect(screen.getByRole("link", { name: /Ana/ })).toHaveAttribute(
      "href",
      "/en/profile/ana",
    );
  });
});
