import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function useFollowRefresh(open: boolean) {
  const router = useRouter();
  const isOpen = useRef(open);
  const changed = useRef(false);
  const inFlight = useRef(new Set<string>());
  useEffect(() => {
    isOpen.current = open;
    if (!open && changed.current) {
      changed.current = false;
      router.refresh();
    }
  }, [open, router]);
  useEffect(() => {
    const keyOf = (event: Event) =>
      (event as CustomEvent<{ key: string }>).detail?.key;
    const pending = (event: Event) => {
      const key = keyOf(event);
      if (isOpen.current && key) inFlight.current.add(key);
    };
    const failed = (event: Event) => {
      const key = keyOf(event);
      if (key) inFlight.current.delete(key);
    };
    const success = (event: Event) => {
      const key = keyOf(event);
      if (isOpen.current) {
        changed.current = true;
        if (key) inFlight.current.delete(key);
      } else if (key && inFlight.current.delete(key)) {
        router.refresh();
      }
    };
    window.addEventListener("filmgram-follow-pending", pending);
    window.addEventListener("filmgram-follow-change", success);
    window.addEventListener("filmgram-follow-failed", failed);
    return () => {
      window.removeEventListener("filmgram-follow-pending", pending);
      window.removeEventListener("filmgram-follow-change", success);
      window.removeEventListener("filmgram-follow-failed", failed);
    };
  }, [router]);
}
