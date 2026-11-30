import { expect, it } from "vitest";
import { mediaTypeLabel } from "./media-type-label";
it("localizes film and series labels", () => {
  expect(
    ["pt-BR", "en", "es"].map((locale) => mediaTypeLabel("tv", locale)),
  ).toEqual(["Série", "Series", "Serie"]);
  expect(
    ["pt-BR", "en", "es"].map((locale) => mediaTypeLabel("movie", locale)),
  ).toEqual(["Filme", "Film", "Película"]);
});
