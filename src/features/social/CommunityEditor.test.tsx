import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useEffectEvent } from "react";
import { expect, it, vi } from "vitest";
const { submit, load } = vi.hoisted(() => ({ submit: vi.fn(), load: vi.fn() }));
vi.mock("./actions", () => ({
  submitReviewFromModal: submit,
  loadOwnReviewVersion: load,
}));
vi.mock("./RichReviewEditor", () => ({
  overflowLegacyVideo: () => null,
  RichReviewEditor: ({ onChange }: { onChange: (value: unknown) => void }) => {
    const initialize = useEffectEvent(() => {
      onChange({
        blocks: [{ type: "paragraph", children: [{ text: "My draft" }] }],
      });
    });
    useEffect(() => {
      initialize();
    }, []);
    return <div role="textbox" />;
  },
}));
vi.mock("@/components/FilmgramRating", () => ({
  FilmgramRatingPicker: () => <input name="rating" defaultValue="7" />,
}));
import {
  CommunityEditor,
  CommunityEditorContext,
  type EditorContext,
} from "./CommunityEditor";

it("preserves an old draft after replacement and only rebases on explicit consent", async () => {
  sessionStorage.clear();
  sessionStorage.setItem(
    "filmgram-review-draft:user:movie:42",
    JSON.stringify({
      rating: "7",
      document: {
        blocks: [{ type: "paragraph", children: [{ text: "My draft" }] }],
      },
      reviewId: "old",
      expectedUpdatedAt: "2026-01-01T00:00:00Z",
    }),
  );
  load.mockResolvedValue({ id: "new", updated_at: "2026-02-01T00:00:00Z" });
  submit.mockResolvedValue({ conflict: false });
  const context = {
    own: {
      id: "new",
      rating: 7,
      body: "Current",
      body_document: null,
      youtube_video_id: null,
      updated_at: "2026-02-01T00:00:00Z",
    },
    editingTrigger: document.createElement("button"),
    setEditingTrigger: vi.fn(),
    locale: "en",
    mediaType: "movie",
    tmdbId: 42,
    userId: "user",
    next: "/en/title/movie/42",
    refresh: vi.fn().mockResolvedValue(undefined),
    onDeleted: vi.fn(),
    guardRef: { current: null },
    registerGuard: vi.fn(),
  } satisfies EditorContext;
  render(
    <CommunityEditorContext.Provider value={context}>
      <CommunityEditor />
    </CommunityEditorContext.Provider>,
  );
  fireEvent.submit(
    (await screen.findByRole("button", { name: /publish/i })).closest("form")!,
  );
  expect(await screen.findByText(/changed in another session/i)).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
  expect(
    sessionStorage.getItem("filmgram-review-draft:user:movie:42"),
  ).toContain("My draft");
  fireEvent.click(
    screen.getByRole("button", {
      name: /use my draft over the current version/i,
    }),
  );
  await waitFor(() => expect(load).toHaveBeenCalled());
  await waitFor(() =>
    expect(screen.queryByText(/changed in another session/i)).toBeNull(),
  );
  fireEvent.submit(
    screen.getByRole("button", { name: /publish/i }).closest("form")!,
  );
  await waitFor(() => expect(submit).toHaveBeenCalled());
  const sent = submit.mock.lastCall?.[0];
  if (!(sent instanceof FormData))
    throw new Error("Expected the submitted review");
  expect(sent.get("review_id")).toBe("new");
  expect(sent.get("expected_updated_at")).toBe("2026-02-01T00:00:00Z");
  expect(sent.get("body_document")).toContain("My draft");
});
