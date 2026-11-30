import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/features/auth/actions", () => ({
  signOut: vi.fn(async () => true),
}));
import { ProfileAccountMenu } from "./ProfileAccountMenu";

describe("sign-out errors", () => {
  it.each([
    ["en", "Sign out", "Could not sign out. Please try again."],
    ["pt-BR", "Sair", "Não foi possível sair. Tente novamente."],
    ["es", "Salir", "No se pudo cerrar sesión. Inténtalo de nuevo."],
  ])("shows retry feedback in %s", async (locale, button, message) => {
    const user = userEvent.setup();
    render(<ProfileAccountMenu locale={locale} />);
    await user.click(screen.getByRole("button"));
    await user.click(screen.getByRole("button", { name: button }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: button })).toBeEnabled();
  });
});
