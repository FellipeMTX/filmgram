"use client";
import { createContext, useContext } from "react";
export const ReviewPostModal = createContext<{
  open: boolean;
  mode: "read" | "discussion";
  feed: boolean;
  openDiscussion?: (button: HTMLButtonElement) => void;
}>({ open: false, mode: "read", feed: false });
export const useReviewPostModal = () => useContext(ReviewPostModal);
