import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getFavorites } from "./queries";

describe("saved title pagination", () => {
  it("requests a stable page beyond the 1000-row service limit", async () => {
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      range: vi.fn(),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockReturnValue(query);
    query.range.mockResolvedValue({ data: [{ tmdb_id: 1 }], error: null });
    const db = { from: vi.fn().mockReturnValue(query) };
    await getFavorites(db as never, "user", 21);
    expect(query.order.mock.calls).toEqual([
      ["created_at", { ascending: false }],
      ["media_type", { ascending: false }],
      ["tmdb_id", { ascending: false }],
    ]);
    expect(query.range).toHaveBeenCalledWith(1000, 1050);
  });
});
