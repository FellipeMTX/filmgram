import { expect, test } from "@playwright/test";

test("missing titles and unmatched routes use the localized 404", async ({
  page,
}) => {
  for (const [locale, heading, action] of [
    ["en", "Page not found", "Back to Discover"],
    ["pt-BR", "Página não encontrada", "Voltar para Descobrir"],
    ["es", "Página no encontrada", "Volver a Descubrir"],
  ]) {
    for (const path of ["title/movie/99999999", "unknown-page"]) {
      const response = await page.goto(`/${locale}/${path}`);
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("main").getByRole("link", { name: action, exact: true }),
      ).toHaveAttribute("href", `/${locale}/discover`);
    }
  }
});

test("missing playlists retain locale and return action on direct access", async ({
  page,
}) => {
  for (const [locale, heading, action] of [
    ["en", "Playlist unavailable", "View playlists"],
    ["pt-BR", "Playlist indisponível", "Ver playlists"],
    ["es", "Lista no disponible", "Ver listas"],
  ]) {
    for (const id of ["not-a-uuid", "00000000-0000-0000-0000-000000000000"]) {
      const response = await page.goto(`/${locale}/playlists/${id}`);
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole("heading", { name: heading, exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("main").getByRole("link", { name: action, exact: true }),
      ).toHaveAttribute("href", `/${locale}/playlists`);
    }
  }
});

test("uses the branded fallback outside supported locale routes", async ({
  page,
}) => {
  const response = await page.goto("/de/not-a-real-route");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: "Back to Discover", exact: true }),
  ).toHaveAttribute("href", "/en/discover");
});
