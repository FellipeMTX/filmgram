import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({
  usePathname: () => "/pt-BR/title/movie/42",
  useSearchParams: () =>
    new URLSearchParams(
      "country=BR&tab=reviews&review=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    ),
}));
vi.mock("next/image", () => ({
  default: () => null,
  getImageProps: () => ({ props: { src: "/image.webp" } }),
}));
vi.mock("./actions", () => ({
  signIn: vi.fn(async () => {}),
  signInWithEmail: vi.fn(async () => false),
}));
import { SignInPanel } from "./SignInPanel";

describe("review sign-in destination", () => {
  it("keeps the chosen review and its fragment while merging current filters", () => {
    const target = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    window.history.replaceState(
      {},
      "",
      "/pt-BR/title/movie/42?review=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa#review-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    );
    render(
      <SignInPanel
        locale="pt-BR"
        next={`/pt-BR/title/movie/42?review=${target}#review-${target}`}
        context="title-review"
        compact
      />,
    );
    const form = screen
      .getByRole("button", { name: "Entrar com Google" })
      .closest("form")!;
    const next = form.elements.namedItem("next") as HTMLInputElement;
    expect(next.value).toBe(
      `/pt-BR/title/movie/42?country=BR&tab=reviews&review=${target}#review-${target}`,
    );
    fireEvent.submit(form);
    expect(next.value).toBe(
      `/pt-BR/title/movie/42?country=BR&tab=reviews&review=${target}#review-${target}`,
    );
  });
});
