import { headers } from "next/headers";
import { MissingPage } from "@/features/catalog/MissingPage";

export default async function NotFound() {
  const requestHeaders = await headers();
  const locale = requestHeaders.get("x-filmgram-locale") || "en";
  const path = requestHeaders.get("x-filmgram-path") || "";
  return (
    <MissingPage
      locale={locale}
      playlist={/^\/(?:en|pt-BR|es)\/playlists\/[^/]+\/?$/.test(path)}
    />
  );
}
