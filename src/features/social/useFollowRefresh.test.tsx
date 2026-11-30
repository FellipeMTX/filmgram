import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { useFollowRefresh } from "./useFollowRefresh";

it("refreshes after closing and after a follow that finishes after closing", () => {
  refresh.mockClear();
  const { rerender } = renderHook(({ open }) => useFollowRefresh(open), {
    initialProps: { open: true },
  });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-follow-change", {
        detail: { key: "viewer:author" },
      }),
    );
  });
  expect(refresh).not.toHaveBeenCalled();
  rerender({ open: false });
  expect(refresh).toHaveBeenCalledTimes(1);
  rerender({ open: true });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-follow-pending", {
        detail: { key: "viewer:author" },
      }),
    );
  });
  rerender({ open: false });
  act(() => {
    window.dispatchEvent(
      new CustomEvent("filmgram-follow-change", {
        detail: { key: "viewer:author" },
      }),
    );
  });
  expect(refresh).toHaveBeenCalledTimes(2);
});
