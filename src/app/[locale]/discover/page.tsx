import Link from "next/link";
import {
  getTrending,
  getTopRated,
  getFeedTitle,
  getPopular,
  type MediaType,
  type Title,
} from "@/integrations/tmdb";
import { messages } from "@/i18n/messages";
import { supabase, currentUser } from "@/integrations/supabase";
import { Hero } from "@/features/catalog/Hero";
import { Shelf } from "@/features/catalog/Cards";
import { container } from "@/lib/layout";
import { getRecentViewingTitles } from "@/features/profile/queries";
import { CatalogRetry } from "@/features/catalog/CatalogRetry";
import { SocialEmpty } from "@/features/social/SocialEmpty";
export default async function Discover({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { locale } = await params,
    query = await searchParams,
    t = messages(locale);
  const type: "all" | MediaType =
    query.type === "movie" || query.type === "tv" ? query.type : "all";
  const [trendingResult, topRatedResult, user, db] = await Promise.all([
    getTrending(locale, type).then(
      (data) => ({ data, failed: false }),
      () => ({ data: [], failed: true }),
    ),
    getTopRated(locale, type).then(
      (data) => ({ data, failed: false }),
      () => ({ data: [], failed: true }),
    ),
    currentUser(),
    supabase(),
  ]);
  const items = trendingResult.data;
  const topRated = topRatedResult.data;
  const copy =
    catalogCopy[locale as keyof typeof catalogCopy] || catalogCopy.en;
  const hero = [...items.slice(0, 3), ...topRated, ...items]
    .filter(
      (item, index, all) =>
        all.findIndex(
          (x) => x.id === item.id && x.media_type === item.media_type,
        ) === index,
    )
    .slice(0, 5);
  let watched: {
    media_type: MediaType;
    tmdb_id: number;
    media_title: string;
    poster_path: string | null;
    genre_ids: number[];
  }[] = [];
  let liked: { media_type: MediaType; tmdb_id: number }[] = [];
  let recentHistory: Awaited<ReturnType<typeof getRecentViewingTitles>> | null =
    null;
  let recentUnavailable = false;
  let sampleUnavailable = false;
  if (db) {
    const [{ data: likes }, historyResult, recentResult] = await Promise.all([
      db.rpc(
        "most_liked_titles",
        type === "all" ? { p_limit: 12 } : { p_limit: 12, p_media_type: type },
      ),
      user
        ? db
            .from("watched")
            .select("media_type,tmdb_id,media_title,poster_path,genre_ids")
            .eq("user_id", user.id)
            .order("watched_at", { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [], error: null }),
      user
        ? getRecentViewingTitles(db, type).then(
            (data) => ({ data, error: false }),
            () => ({ data: null, error: true }),
          )
        : Promise.resolve({ data: null, error: false }),
    ]);
    liked = (likes || []) as typeof liked;
    watched = (historyResult.data || []) as typeof watched;
    sampleUnavailable = !!historyResult.error;
    recentHistory = recentResult.data;
    recentUnavailable = recentResult.error;
  }
  const genres = new Map<number, number>();
  watched.forEach((x) =>
    (x.genre_ids || []).forEach((g) => genres.set(g, (genres.get(g) || 0) + 1)),
  );
  const watchedKeys = new Set(
    watched.map((x) => `${x.media_type}-${x.tmdb_id}`),
  );
  // Check only the current candidates against the complete library, not just
  // the recent sample used to score genres. Fail closed if this lookup fails.
  let candidateLookupFailed = sampleUnavailable;
  if (db && user && items.length) {
    const checks = await Promise.all(
      (["movie", "tv"] as const).map(async (mediaType) => {
        const ids = items
          .filter((item) => item.media_type === mediaType)
          .map((item) => item.id);
        if (!ids.length) return { data: [], error: null };
        return db
          .from("watched")
          .select("media_type,tmdb_id")
          .eq("user_id", user.id)
          .eq("media_type", mediaType)
          .in("tmdb_id", ids);
      }),
    );
    candidateLookupFailed ||= checks.some((result) => !!result.error);
    checks.forEach((result) =>
      result.data?.forEach((row) =>
        watchedKeys.add(`${row.media_type}-${row.tmdb_id}`),
      ),
    );
  }
  const recommended = (candidateLookupFailed ? [] : items)
    .filter(
      (x) =>
        !watchedKeys.has(`${x.media_type}-${x.id}`) &&
        x.genre_ids?.some((g) => genres.has(g)),
    )
    .sort(
      (a, b) =>
        (b.genre_ids || []).reduce((n, g) => n + (genres.get(g) || 0), 0) -
        (a.genre_ids || []).reduce((n, g) => n + (genres.get(g) || 0), 0),
    );
  const mostLiked = (
    await Promise.all(
      liked
        .filter((x) => type === "all" || x.media_type === type)
        .slice(0, 12)
        .map((x) =>
          getFeedTitle(locale, x.media_type, x.tmdb_id).catch(() => null),
        ),
    )
  ).filter((x): x is Title => !!x);
  const popularResult =
    mostLiked.length < 10
      ? await getPopular(locale, type).then(
          (data) => ({ data, failed: false }),
          () => ({ data: [], failed: true }),
        )
      : { data: [], failed: false };
  const popular = popularResult.data;
  const showMostLiked =
    mostLiked.length >= 10 || (mostLiked.length > 0 && !popular.length);
  const recent: Title[] = (recentHistory?.items || []).map((x) => ({
    id: x.tmdbId,
    media_type: x.mediaType,
    title: x.title,
    poster_path: x.posterPath,
    watched_at: x.lastWatchedAt,
  }));
  return (
    <main>
      <div className={container}>
        <Link
          className="inline-block mt-5 text-sm font-bold text-primary underline underline-offset-4"
          href={`/${locale}/search`}
        >
          {copy.search}
        </Link>
        <div
          className="flex h-[62px] items-center gap-[26px] mobile:my-2 mobile:mb-5 mobile:h-auto mobile:gap-2"
          aria-label={t.mediaType}
        >
          {(
            [
              ["all", t.all],
              ["movie", t.films],
              ["tv", t.series],
            ] as const
          ).map(([value, label]) => (
            <Link
              key={value}
              aria-current={type === value ? "page" : undefined}
              className={`flex h-full items-center border-b-2 text-sm font-bold mobile:h-[38px] mobile:flex-1 mobile:justify-center mobile:rounded-[9px] mobile:border ${type === value ? "border-primary text-button-foreground mobile:bg-primary mobile:text-filter-foreground" : "border-transparent text-filter-muted mobile:border-filter-border"}`}
              href={`/${locale}/discover?type=${value}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
      {trendingResult.failed &&
      topRatedResult.failed &&
      popularResult.failed &&
      !mostLiked.length ? (
        <div className={`${container} py-12`} role="alert">
          <SocialEmpty
            compact
            title={copy.failure}
            message={copy.failureDetail}
          >
            <CatalogRetry label={copy.retry} />
          </SocialEmpty>
        </div>
      ) : !hero.length &&
        !popular.length &&
        !mostLiked.length &&
        !trendingResult.failed &&
        !topRatedResult.failed &&
        !popularResult.failed ? (
        <div className={`${container} py-12`}>
          <SocialEmpty
            compact
            title={copy.empty[type]}
            message={type === "all" ? copy.emptyAllDetail : copy.emptyDetail}
            action={
              type === "all"
                ? undefined
                : { href: `/${locale}/discover`, label: copy.showAll }
            }
          />
        </div>
      ) : (
        <>
          {hero.length > 0 && (
            <Hero
              key={type}
              items={hero}
              locale={locale}
              trendingKeys={items
                .slice(0, 3)
                .map((x) => `${x.media_type}-${x.id}`)}
            />
          )}
          <div className={container}>
            {trendingResult.failed ? (
              <SectionFailure
                title={t.recommended}
                message={copy.sectionFailure}
                detail={copy.sectionDetail}
                retry={copy.retry}
              />
            ) : (
              <Shelf
                title={t.recommended}
                items={recommended}
                locale={locale}
                empty={candidateLookupFailed ? t.error : t.noRecommendations}
              />
            )}
            {trendingResult.failed ? (
              <SectionFailure
                title={t.trending}
                message={copy.sectionFailure}
                detail={copy.sectionDetail}
                retry={copy.retry}
              />
            ) : (
              <Shelf
                title={t.trending}
                items={items.slice(0, 12)}
                locale={locale}
              />
            )}
            {topRatedResult.failed ? (
              <SectionFailure
                title={t.topRated}
                message={copy.sectionFailure}
                detail={copy.sectionDetail}
                retry={copy.retry}
              />
            ) : (
              <Shelf
                title={t.topRated}
                items={topRated.slice(0, 12)}
                locale={locale}
              />
            )}
            {(showMostLiked || !popularResult.failed) && (
              <Shelf
                title={showMostLiked ? t.mostLiked : t.popularTmdb}
                items={showMostLiked ? mostLiked : popular}
                locale={locale}
              />
            )}
            {popularResult.failed && (
              <SectionFailure
                title={t.popularTmdb}
                message={copy.sectionFailure}
                detail={copy.sectionDetail}
                retry={copy.retry}
              />
            )}
          </div>
        </>
      )}
      <div className={container}>
        <Shelf
          title={t.recent}
          items={recent}
          locale={locale}
          empty={recentUnavailable ? t.error : t.noWatched}
        />
      </div>
    </main>
  );
}

const catalogCopy = {
  en: {
    search: "Search films, series and profiles",
    failure: "The catalog is temporarily unavailable.",
    failureDetail: "Please try again in a moment.",
    sectionFailure: "This section is temporarily unavailable.",
    sectionDetail: "Please try again in a moment.",
    empty: {
      all: "No titles are available yet.",
      movie: "No films are available yet.",
      tv: "No series are available yet.",
    },
    emptyAllDetail: "Titles will appear here when the catalog is updated.",
    showAll: "View all",
    emptyDetail: "Try another filter or come back later.",
    retry: "Try again",
  },
  "pt-BR": {
    search: "Buscar filmes, séries e perfis",
    failure: "O catálogo está temporariamente indisponível.",
    failureDetail: "Tente novamente em instantes.",
    sectionFailure: "Esta seção está temporariamente indisponível.",
    sectionDetail: "Tente novamente em instantes.",
    empty: {
      all: "Nenhum título disponível",
      movie: "Nenhum filme disponível",
      tv: "Nenhuma série disponível",
    },
    emptyAllDetail: "Quando houver títulos no catálogo, eles aparecerão aqui.",
    showAll: "Ver todos",
    emptyDetail: "Experimente outro filtro ou volte mais tarde.",
    retry: "Tentar novamente",
  },
  es: {
    search: "Buscar películas, series y perfiles",
    failure: "El catálogo no está disponible temporalmente.",
    failureDetail: "Inténtalo de nuevo en unos momentos.",
    sectionFailure: "Esta sección no está disponible temporalmente.",
    sectionDetail: "Inténtalo de nuevo en unos momentos.",
    empty: {
      all: "Aún no hay títulos disponibles",
      movie: "Aún no hay películas disponibles",
      tv: "Aún no hay series disponibles",
    },
    emptyAllDetail:
      "Los títulos aparecerán aquí cuando se actualice el catálogo.",
    showAll: "Ver todos",
    emptyDetail: "Prueba otro filtro o vuelve más tarde.",
    retry: "Intentar de nuevo",
  },
};

function SectionFailure({
  title,
  message,
  detail,
  retry,
}: {
  title: string;
  message: string;
  detail: string;
  retry: string;
}) {
  return (
    <section className="my-11 mobile:my-[29px]">
      <h2 className="mb-[18px] font-display text-[25px]">{title}</h2>
      <div role="alert">
        <SocialEmpty compact title={message} message={detail}>
          <CatalogRetry label={retry} />
        </SocialEmpty>
      </div>
    </section>
  );
}
