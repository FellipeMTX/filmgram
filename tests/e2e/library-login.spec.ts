import { expect, test } from "@playwright/test";

test("saved titles and person reviews offer both sign-in methods and retain the destination", async ({
  page,
}) => {
  test.skip(process.env.FILMGRAM_E2E_AUTH !== "1", "Requires local Supabase");
  for (const [locale, google, email, password] of [
    ["en", "Sign in with Google", "Email", "Password"],
    ["pt-BR", "Entrar com Google", "E-mail", "Senha"],
    ["es", "Continuar con Google", "Correo electrónico", "Contraseña"],
  ] as const) {
    for (const [path, expected] of [
      ["favorites?page=2", `/${locale}/favorites?page=2`],
      [
        "person/3223?type=movie&activity=all&q=Face%2FOff",
        `/${locale}/person/3223?type=movie&activity=all&q=Face%2FOff#person-reviews`,
      ],
    ] as const) {
      await page.goto(`/${locale}/${path}`);
      const main = page.getByRole("main");
      await expect(
        main.getByRole("button", { name: google, exact: true }),
      ).toBeVisible();
      await expect(main.getByLabel(email, { exact: true })).toBeVisible();
      await expect(main.getByLabel(password, { exact: true })).toBeVisible();
      for (const input of await main.locator('input[name="next"]').all())
        await expect(input).toHaveValue(expected);
    }
  }
});
