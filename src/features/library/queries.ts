import "server-only";
import type { supabase } from "@/integrations/supabase";

type Client = NonNullable<Awaited<ReturnType<typeof supabase>>>;

export async function getFavorites(db: Client, userId: string, page = 1) {
  const { data, error } = await db
    .from("favorites")
    .select("media_type,tmdb_id,media_title,poster_path")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("media_type", { ascending: false })
    .order("tmdb_id", { ascending: false })
    .range((page - 1) * 50, page * 50);
  if (error) throw error;
  return data;
}
