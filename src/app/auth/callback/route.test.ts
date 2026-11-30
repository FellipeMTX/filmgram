import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("@/integrations/supabase", () => ({
  supabase: async () => ({
    auth: {
      exchangeCodeForSession: vi
        .fn()
        .mockResolvedValue({ error: new Error("invalid code") }),
    },
  }),
}));
import { GET } from "./route";
describe("OAuth callback", () => {
  it("returns provider denial to the localized page without a real provider", async () => {
    vi.stubEnv("APP_ORIGIN", "https://filmgram.test");
    const next = "/pt-BR/person/3223?q=Face%2FOff#person-reviews";
    const response = await GET(
      new NextRequest(
        `https://filmgram.test/auth/callback?error=access_denied&next=${encodeURIComponent(next)}`,
      ),
    );
    expect(response.headers.get("location")).toBe(
      "https://filmgram.test/pt-BR/person/3223?q=Face%2FOff&auth_error=1#person-reviews",
    );
    vi.unstubAllEnvs();
  });
});
