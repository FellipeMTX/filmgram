import { narrow, pageTitle, eyebrow } from "@/lib/layout";
import { SignInPanel } from "@/features/auth/SignInPanel";
import Link from "next/link";
import { currentUser, supabase } from "@/integrations/supabase";
import { getFavorites } from "@/features/library/queries";
import { savedCollectionLabels } from "@/features/catalog/saved-collection-labels";
import { messages } from "@/i18n/messages";

export default async function Favorites({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { locale } = await params;
  const t = messages(locale);
  const rawPage = (await searchParams).page;
  const parsed = Number(rawPage);
  const page =
    rawPage && /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger(parsed)
      ? Math.min(parsed, 100000)
      : 1;
  const previous =
    locale === "pt-BR" ? "Anterior" : locale === "es" ? "Anterior" : "Previous";
  const next =
    locale === "pt-BR" ? "Próxima" : locale === "es" ? "Siguiente" : "Next";
  const user = await currentUser();
  const db = await supabase();
  const favorites = user && db ? await getFavorites(db, user.id, page) : [];
  return (
    <main className={narrow}>
      <p className={eyebrow}>{t.collection}</p>
      <h1 className={pageTitle}>{savedCollectionLabels(locale).saved}</h1>
      {user && <p className="text-muted-foreground">{t.private}</p>}
      {!user ? (
        <SignInPanel
          locale={locale}
          next={`/${locale}/favorites${page > 1 ? `?page=${page}` : ""}`}
          context="favorites"
          compact
        />
      ) : favorites.length ? (
        <>
          <ul>
            {favorites.slice(0, 50).map((item) => (
              <li key={`${item.media_type}-${item.tmdb_id}`}>
                <Link
                  href={`/${locale}/title/${item.media_type}/${item.tmdb_id}`}
                >
                  {item.media_title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-muted-foreground">{t.noFavorites}</p>
      )}
      {user && (page > 1 || favorites.length > 50) && (
        <nav
          aria-label={
            locale === "pt-BR"
              ? "Paginação"
              : locale === "es"
                ? "Paginación"
                : "Pagination"
          }
          className="mt-6 flex gap-4"
        >
          {page > 1 && (
            <Link href={`/${locale}/favorites?page=${page - 1}`}>
              {previous}
            </Link>
          )}
          {favorites.length > 50 && (
            <Link href={`/${locale}/favorites?page=${page + 1}`}>{next}</Link>
          )}
        </nav>
      )}
    </main>
  );
}
