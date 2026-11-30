import type { ReactNode } from "react";

export type ReviewPostProps = {
  reviewId: string;
  tmdbId: number;
  placement?: "title";
  mediaType?: "movie" | "tv";
  locale: string;
  author: { name: string; href?: string; avatarUrl?: string | null };
  authorId?: string;
  viewerId?: string | null;
  followed?: boolean;
  date: string;
  title: string;
  year?: string | number | null;
  rating?: number | null;
  text: string;
  content?: unknown;
  titleHref: string;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  trailerUrl?: string | null;
  interaction?: ReactNode;
};
