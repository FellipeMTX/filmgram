"use server";
import { revalidatePath } from "next/cache";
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
export async function setTitleState(form: FormData) {
  const { db, user } = await auth();
  const table = text(form, "table");
  const desired = text(form, "desired");
  if (
    (table !== "watched" && table !== "title_likes") ||
    (desired !== "true" && desired !== "false")
  )
    throw new Error("Invalid action");
  const media_type = text(form, "media_type"),
    tmdb_id = Number(text(form, "tmdb_id"));
  if (
    !["movie", "tv"].includes(media_type) ||
    !Number.isSafeInteger(tmdb_id) ||
    tmdb_id <= 0
  )
    throw new Error("Invalid title");
  const key = { user_id: user.id, media_type, tmdb_id };
  const options = {
    onConflict: "user_id,media_type,tmdb_id",
    ignoreDuplicates: true,
  };
  const result =
    desired === "false"
      ? await db.from(table).delete().match(key)
      : table === "title_likes"
        ? await db.from("title_likes").upsert(key, options)
        : await db.from("watched").upsert(
            {
              ...key,
              media_title: text(form, "media_title"),
              poster_path: text(form, "poster_path") || null,
              genre_ids: text(form, "genre_ids")
                .split(",")
                .filter(Boolean)
                .map(Number),
            },
            options,
          );
  if (result.error) throw result.error;
  revalidatePath("/", "layout");
}
export async function setTitleCollection(form: FormData) {
  const { db, user } = await auth();
  const media_type = text(form, "media_type");
  const tmdb_id = Number(text(form, "tmdb_id"));
  const destination = text(form, "destination");
  const desired = text(form, "desired");
  if (
    !["movie", "tv"].includes(media_type) ||
    !Number.isSafeInteger(tmdb_id) ||
    tmdb_id <= 0 ||
    !["true", "false"].includes(desired)
  )
    throw new Error("Invalid collection request");
  const saved = desired === "true";
  if (destination === "saved") {
    const key = { user_id: user.id, media_type, tmdb_id };
    const result = saved
      ? await db.from("favorites").upsert(
          {
            ...key,
            media_title: text(form, "media_title"),
            poster_path: text(form, "poster_path") || null,
            genre_ids: text(form, "genre_ids")
              .split(",")
              .filter(Boolean)
              .map(Number),
          },
          { onConflict: "user_id,media_type,tmdb_id", ignoreDuplicates: true },
        )
      : await db.from("favorites").delete().match(key);
    if (result.error) throw result.error;
  } else {
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(destination))
      throw new Error("Invalid playlist");
    const owner = await db
      .from("playlists")
      .select("id")
      .eq("id", destination)
      .eq("user_id", user.id)
      .maybeSingle();
    if (owner.error) throw owner.error;
    if (!owner.data) throw new Error("Playlist not accessible");
    if (saved) {
      const result = await db.rpc("append_playlist_item", {
        p_playlist_id: destination,
        p_media_type: media_type,
        p_tmdb_id: tmdb_id,
        p_media_title: text(form, "media_title"),
        p_poster_path: text(form, "poster_path") || undefined,
      });
      if (result.error) throw result.error;
    } else {
      const item = await db
        .from("playlist_items")
        .select("id")
        .eq("playlist_id", destination)
        .eq("media_type", media_type)
        .eq("tmdb_id", tmdb_id)
        .maybeSingle();
      if (item.error) throw item.error;
      if (item.data) {
        const result = await db.rpc("remove_playlist_item", {
          p_playlist_id: destination,
          p_item_id: item.data.id,
        });
        if (result.error) throw result.error;
      }
    }
  }
  revalidatePath("/", "layout");
  return saved;
}
