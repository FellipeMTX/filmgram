import { expect, it } from "vitest";
import { overflowLegacyVideo } from "./RichReviewEditor";
it("keeps a legacy attachment separate when the document already has 100 blocks", () => {
  const document = {
    blocks: Array.from({ length: 100 }, () => ({
      type: "paragraph" as const,
      children: [{ text: "text" }],
    })),
  };
  expect(overflowLegacyVideo(document, "abcdefghijk")).toBe("abcdefghijk");
  expect(
    overflowLegacyVideo(
      { blocks: document.blocks.slice(0, 99) },
      "abcdefghijk",
    ),
  ).toBeNull();
});

it("keeps an attachment separate when serialization would exceed 90000 characters", () => {
  const document = {
    blocks: Array.from({ length: 9 }, () => ({
      type: "paragraph" as const,
      children: Array.from({ length: 9 }, () => ({
        text: "a",
        href: `https://example.com/${"x".repeat(1064)}`,
      })),
    })),
  };
  // The original document fits, but the video block would exceed the same limit as the action.
  expect(JSON.stringify(document).length).toBe(89985);
  expect(overflowLegacyVideo(document, "abcdefghijk")).toBe("abcdefghijk");
});
