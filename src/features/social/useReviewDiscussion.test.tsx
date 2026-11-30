import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const { createReviewComment, loadReviewComments } = vi.hoisted(() => ({
  createReviewComment: vi.fn(),
  loadReviewComments: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/en/following" }));
vi.mock("./discussion-loader", () => ({ loadReviewComments }));
vi.mock("./review-discussion-actions", () => ({
  createReviewComment,
  setReviewLike: vi.fn(),
  setReviewCommentLike: vi.fn(),
  updateReviewComment: vi.fn(),
  deleteReviewComment: vi.fn(),
}));
import { useReviewDiscussion } from "./useReviewDiscussion";

beforeEach(() => {
  vi.clearAllMocks();
  loadReviewComments.mockResolvedValue({ comments: [], nextCursor: null });
});

it("synchronizes a newly posted comment across two copies of the discussion", async () => {
  const comment = {
    id: "comment",
    reviewId: "review",
    parentId: null,
    replyToHandle: null,
    userId: "user",
    body: "Hello",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    deletedAt: null,
    likeCount: 0,
    liked: false,
    profile: null,
  };
  createReviewComment.mockResolvedValue({ comment, commentCount: 1 });
  const first = renderHook(() => useReviewDiscussion({ reviewId: "review" }));
  const second = renderHook(() => useReviewDiscussion({ reviewId: "review" }));
  await act(async () => {
    await first.result.current.load();
    await second.result.current.load();
  });
  act(() => first.result.current.setDraft("Hello"));
  act(() => first.result.current.submitComment());
  await waitFor(() =>
    expect(second.result.current.comments).toEqual([comment]),
  );
  expect(first.result.current.comments).toEqual([comment]);
  expect(second.result.current.commentCount).toBe(1);
});

it("keeps partial pages and applies edits received while a page is loading", async () => {
  const base = {
    id: "first",
    reviewId: "review",
    parentId: null,
    replyToHandle: null,
    userId: "user",
    body: "Old",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    deletedAt: null,
    likeCount: 0,
    liked: false,
    profile: null,
  };
  let resolvePage!: (page: unknown) => void;
  loadReviewComments.mockReturnValue(
    new Promise((resolve) => {
      resolvePage = resolve;
    }),
  );
  const discussion = renderHook(() =>
    useReviewDiscussion({ reviewId: "review" }),
  );
  let loading!: Promise<void>;
  act(() => {
    loading = discussion.result.current.load();
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-review-change", {
        detail: { reviewId: "review", comment: { ...base, body: "Edited" } },
      }),
    );
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-review-change", {
        detail: {
          reviewId: "review",
          comment: { ...base, id: "outside", body: "Outside page" },
        },
      }),
    );
  });
  await act(async () => {
    resolvePage({
      comments: [base],
      nextCursor: { createdAt: "2026-01-01", id: "first" },
    });
    await loading;
  });
  expect(discussion.result.current.comments).toEqual([
    { ...base, body: "Edited" },
  ]);
  expect(discussion.result.current.next).toEqual({
    createdAt: "2026-01-01",
    id: "first",
  });
});

it("clears a remotely deleted reply target while preserving typed text", () => {
  const comment = {
    id: "comment",
    reviewId: "review",
    parentId: null,
    replyToHandle: null,
    userId: "user",
    body: "Hello",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    deletedAt: null,
    likeCount: 0,
    liked: false,
    profile: { displayName: "Alice", handle: "alice", avatarUrl: null },
  };
  const discussion = renderHook(() =>
    useReviewDiscussion({ reviewId: "review" }),
  );
  act(() => {
    discussion.result.current.setReplyTo(comment);
    discussion.result.current.setDraft("@alice My reply");
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-review-change", {
        detail: {
          reviewId: "review",
          comment: { ...comment, deletedAt: "2026-01-02", body: null },
        },
      }),
    );
  });
  expect(discussion.result.current.replyTo).toBeNull();
  expect(discussion.result.current.draft).toBe("My reply");
});

it("does not restore deleted text when a delayed like arrives", async () => {
  const row = {
    id: "comment",
    reviewId: "review",
    parentId: null,
    replyToHandle: null,
    userId: "user",
    body: "Old",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    deletedAt: null,
    likeCount: 0,
    liked: false,
    profile: null,
  };
  loadReviewComments.mockResolvedValue({ comments: [row], nextCursor: null });
  const discussion = renderHook(() =>
    useReviewDiscussion({ reviewId: "review" }),
  );
  await act(async () => {
    await discussion.result.current.load();
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-review-change", {
        detail: {
          reviewId: "review",
          comment: { ...row, body: null, deletedAt: "2026-01-02" },
        },
      }),
    );
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-review-change", {
        detail: {
          reviewId: "review",
          commentLike: { id: row.id, count: 1, liked: true },
        },
      }),
    );
  });
  expect(discussion.result.current.comments[0]).toMatchObject({
    body: null,
    deletedAt: "2026-01-02",
    likeCount: 1,
    liked: true,
  });
});
