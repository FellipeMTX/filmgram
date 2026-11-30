"use server";
import {
  parseReviewContent,
  REVIEW_CONTENT_MAX_LENGTH,
  reviewPlainText,
  reviewVideoId,
} from "./review-content";
import { supabase } from "@/integrations/supabase";
const text = (f: FormData, k: string) => String(f.get(k) || "").trim();
async function auth() {
  const db = await supabase();
  if (!db) throw new Error("Authentication is not configured");
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) throw new Error("Please sign in");
  return { db, user };
}
export async function submitReviewFromModal(form: FormData) {
  const { db, user } = await auth();
  const ratingInput = form.get("rating");
  const rating = Number(ratingInput);
  const media_type = text(form, "media_type"),
    tmdb_id = Number(text(form, "tmdb_id"));
  if (
    typeof ratingInput !== "string" ||
    !/^(?:[0-9]|10)$/.test(ratingInput) ||
    !Number.isInteger(rating) ||
    !["movie", "tv"].includes(media_type) ||
    !Number.isInteger(tmdb_id) ||
    tmdb_id <= 0
  )
    throw new Error("Invalid review");
  const payload = text(form, "body_document");
  let document = null;
  if (payload) {
    if (payload.length > REVIEW_CONTENT_MAX_LENGTH)
      throw new Error("Invalid review content");
    try {
      document = parseReviewContent(JSON.parse(payload));
    } catch {
      throw new Error("Invalid review content");
    }
    if (!document) throw new Error("Invalid review content");
  }
  const url = text(form, "youtube");
  const videoBlock = document?.blocks.find((block) => block.type === "youtube");
  const video = reviewVideoId(videoBlock?.url ?? url);
  if (url && !video) throw new Error("Enter a valid YouTube video URL");
  const reviewId = text(form, "review_id");
  const expectedUpdatedAt = text(form, "expected_updated_at");
  if (reviewId && !expectedUpdatedAt) return { conflict: true };
  const values = {
    rating,
    body: (document ? reviewPlainText(document) : text(form, "body")) || null,
    body_document: document,
    youtube_video_id: video,
  };
  const result = reviewId
    ? await db
        .from("reviews")
        .update(values)
        .eq("id", reviewId)
        .eq("user_id", user.id)
        .eq("media_type", media_type)
        .eq("tmdb_id", tmdb_id)
        .eq("updated_at", expectedUpdatedAt)
        .select("id")
        .maybeSingle()
    : await db
        .from("reviews")
        .insert({ ...values, user_id: user.id, media_type, tmdb_id });
  const { error } = result;
  if (reviewId && !error && !result.data) return { conflict: true };
  if (error?.code === "23505") return { conflict: true };
  if (error) throw error;
  return { conflict: false };
}

export async function loadOwnReviewVersion(
  mediaType: "movie" | "tv",
  tmdbId: number,
) {
  if (
    !["movie", "tv"].includes(mediaType) ||
    !Number.isSafeInteger(tmdbId) ||
    tmdbId < 1
  )
    throw new Error("Invalid title");
  const { db, user } = await auth();
  const result = await db
    .from("reviews")
    .select("id,updated_at")
    .eq("user_id", user.id)
    .eq("media_type", mediaType)
    .eq("tmdb_id", tmdbId)
    .maybeSingle();
  if (result.error) throw result.error;
  return result.data;
}
