import { describe, expect, it } from "vitest";
import { initialContent } from "./RichReviewEditor";

describe("review editor initial content", () => {
  it("keeps the separate legacy video alongside rich text", () => {
    const content = initialContent(
      { blocks: [{ type: "paragraph", children: [{ text: "Review" }] }] },
      "",
      "abcdefghijk",
    );
    expect(JSON.stringify(content)).toContain(
      "https://www.youtube.com/watch?v=abcdefghijk",
    );
  });
  it("does not duplicate a video already in the document", () => {
    const content = initialContent(
      {
        blocks: [
          {
            type: "youtube",
            url: "https://www.youtube.com/watch?v=abcdefghijk",
          },
        ],
      },
      "",
      "abcdefghijk",
    );
    expect(JSON.stringify(content).match(/abcdefghijk/g)).toHaveLength(1);
  });
});
