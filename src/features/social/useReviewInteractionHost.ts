"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/** Move one portal host between the card and dialog without remounting its children. */
export function useReviewInteractionHost(open: boolean) {
  const inlineHost = useRef<HTMLDivElement>(null);
  const modalHost = useRef<HTMLDivElement>(null);
  const [interactionContainer, setInteractionContainer] =
    useState<HTMLDivElement | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInteractionContainer(document.createElement("div"));
  }, []);
  useLayoutEffect(() => {
    if (!interactionContainer) return;
    const host = open ? modalHost.current : inlineHost.current;
    if (host && interactionContainer.parentNode !== host)
      host.appendChild(interactionContainer);
  }, [open, interactionContainer]);
  const attachModal = useCallback(
    (node: HTMLDivElement | null) => {
      modalHost.current = node;
      if (
        node &&
        interactionContainer &&
        node !== interactionContainer.parentNode
      )
        node.appendChild(interactionContainer);
    },
    [interactionContainer],
  );
  function restoreInline() {
    if (inlineHost.current && interactionContainer)
      inlineHost.current.appendChild(interactionContainer);
  }
  return { inlineHost, attachModal, restoreInline, interactionContainer };
}
