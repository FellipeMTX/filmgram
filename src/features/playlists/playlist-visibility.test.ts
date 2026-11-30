import { beforeEach, describe, expect, it, vi } from "vitest";
const { query, getUser, revalidatePath } = vi.hoisted(() => ({
  query: {
    update: vi.fn(),
    eq: vi.fn(),
    select: vi.fn(),
    maybeSingle: vi.fn(),
  },
  getUser: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/integrations/supabase", () => ({
  supabase: async () => ({ auth: { getUser }, from: () => query }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));
import { setPlaylistVisibility } from "./playlist-detail-actions";
const form = () => {
  const data = new FormData();
  data.set("playlist_id", "00000000-0000-0000-0000-000000000001");
  data.set("expected_public", "true");
  return data;
};
describe("playlist visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    query.update.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: { id: "list" }, error: null });
  });
  it("unpublishes only the owner's expected version", async () => {
    expect(await setPlaylistVisibility({}, form())).toEqual({});
    expect(query.update).toHaveBeenCalledWith({ is_public: false });
    expect(query.eq.mock.calls).toEqual([
      ["id", "00000000-0000-0000-0000-000000000001"],
      ["user_id", "owner"],
      ["is_public", true],
    ]);
    expect(revalidatePath).toHaveBeenCalled();
  });
  it("reports conflicts and unauthenticated attempts", async () => {
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await setPlaylistVisibility({}, form())).toEqual({
      error: "conflict",
    });
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await setPlaylistVisibility({}, form())).toEqual({
      error: "failed",
    });
  });
});
