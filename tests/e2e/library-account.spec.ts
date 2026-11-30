import { expect, test } from "@playwright/test";
import { signUp } from "./account-helper";

test.describe("library ownership and pagination", () => {
  test.skip(process.env.FILMGRAM_E2E_AUTH !== "1", "Requires local Supabase");
  test("unpublishes for visitors and navigates past 1000 saved titles", async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    if (!baseURL) throw new Error("Expected the Playwright app origin");
    const { client, userId: user } = await signUp(page.context(), baseURL);
    const { data: list, error: insertError } = await client
      .from("playlists")
      .insert({ user_id: user, name: "Visibility E2E", is_public: true })
      .select("id")
      .single();
    if (insertError || !list)
      throw insertError || new Error("Expected playlist");
    const visitor = await browser.newContext();
    try {
      const publicPage = await visitor.newPage();
      expect(
        (await publicPage.goto(`${baseURL}/en/playlists/${list.id}`))?.status(),
      ).toBe(200);
      await page.goto(`/en/playlists/${list.id}`);
      await page.getByRole("button", { name: "Make private" }).click();
      await expect(
        page.getByRole("button", { name: "Make public" }),
      ).toBeVisible();
      expect(
        (await publicPage.goto(`${baseURL}/en/playlists/${list.id}`))?.status(),
      ).toBe(404);
      await publicPage.goto(`${baseURL}/en/playlists`);
      await expect(publicPage.getByText("Visibility E2E")).toHaveCount(0);
      const rows = Array.from({ length: 1001 }, (_, i) => ({
        user_id: user,
        media_type: "movie",
        tmdb_id: i + 1,
        media_title: `Saved ${i + 1}`,
        created_at: "2026-01-01T00:00:00Z",
      }));
      for (let i = 0; i < rows.length; i += 200) {
        const result = await client
          .from("favorites")
          .insert(rows.slice(i, i + 200));
        if (result.error) throw result.error;
      }
      await page.goto("/en/favorites?page=20");
      await expect(
        page.getByRole("link", { name: "Saved 2", exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Next", exact: true }).click();
      await expect(
        page.getByRole("link", { name: "Saved 1", exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Previous", exact: true }).click();
      await expect(
        page.getByRole("link", { name: "Saved 2", exact: true }),
      ).toBeVisible();
    } finally {
      await visitor.close();
    }
  });
});
