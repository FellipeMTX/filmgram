import { beforeEach, describe, expect, it, vi } from "vitest";
const { signInWithOAuth, signOutMock, redirectMock } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  signOutMock: vi.fn(),
  redirectMock: vi.fn((url: string): never => {
    throw new Error(`redirect:${url}`);
  }),
}));
vi.mock("@/integrations/supabase", () => ({
  supabase: async () => ({ auth: { signInWithOAuth, signOut: signOutMock } }),
}));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
import { signIn, signOut } from "./actions";
const form = () => {
  const f = new FormData();
  f.set("next", "/pt-BR/person/3223?q=Face%2FOff#person-reviews");
  return f;
};
describe("authentication actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("APP_ORIGIN", "https://filmgram.test");
  });
  it("starts OAuth with a validated callback and redirects to the provider", async () => {
    signInWithOAuth.mockResolvedValue({
      data: { url: "https://provider.test/authorize" },
      error: null,
    });
    await expect(signIn(form())).rejects.toThrow(
      "redirect:https://provider.test/authorize",
    );
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo:
          "https://filmgram.test/auth/callback?next=%2Fpt-BR%2Fperson%2F3223%3Fq%3DFace%252FOff%23person-reviews",
      },
    });
  });
  it("reports failed sign out and does not redirect", async () => {
    signOutMock.mockResolvedValue({ error: new Error("offline") });
    expect(await signOut(false, form())).toBe(true);
    expect(redirectMock).not.toHaveBeenCalled();
    signOutMock.mockRejectedValue(new Error("offline"));
    expect(await signOut(false, form())).toBe(true);
    expect(redirectMock).not.toHaveBeenCalled();
  });
  it("redirects only after successful sign out", async () => {
    signOutMock.mockResolvedValue({ error: null });
    await expect(signOut(false, form())).rejects.toThrow(
      "redirect:/pt-BR/person/3223?q=Face%2FOff#person-reviews",
    );
  });
});
