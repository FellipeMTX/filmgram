import { messages } from "@/i18n/messages";

export function mediaTypeLabel(mediaType: "movie" | "tv", locale: string) {
  const t = messages(locale);
  return mediaType === "tv" ? t.seriesOne : t.film;
}
