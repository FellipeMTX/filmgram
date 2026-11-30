import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { signUp } from "./account-helper";

test("profile search accepts literal underscores and opens the public profile", async ({
  browser,
  page,
  baseURL,
}) => {
  test.skip(process.env.FILMGRAM_E2E_AUTH !== "1", "Requires local Supabase");
  const owner = await browser.newContext();
  const other = await browser.newContext();
  try {
    const stem = randomUUID().slice(0, 8);
    const handle = `cine_${stem}`;
    for (const [context, username] of [
      [owner, handle],
      [other, `cine1${stem}`],
    ] as const) {
      const { client, userId } = await signUp(context, baseURL!);
      const { error } = await client
        .from("profiles")
        .update({ handle: username, display_name: "Filmgram E2E" })
        .eq("id", userId);
      if (error) throw error;
    }
    await page.goto("/en/search?kind=profiles");
    await page.getByRole("searchbox").fill(`@${handle}`);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    const result = page.getByRole("link", { name: new RegExp(handle) });
    await expect(result).toBeVisible();
    await expect(
      page.getByRole("link", { name: new RegExp(`cine1${stem}`) }),
    ).toHaveCount(0);
    await result.click();
    await expect(page).toHaveURL(new RegExp(`/profile/${handle}$`));
    await expect(
      page.getByRole("heading", { name: "Filmgram E2E", exact: true }),
    ).toBeVisible();
  } finally {
    await owner.close();
    await other.close();
  }
});
