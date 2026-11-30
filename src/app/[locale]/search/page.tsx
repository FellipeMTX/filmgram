import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/features/catalog/Cards";
import { SocialEmpty } from "@/features/social/SocialEmpty";
import { supabase } from "@/integrations/supabase";
import { searchTitles } from "@/integrations/tmdb";
import { container } from "@/lib/layout";

const copy = {
  en: {
    title: "Search",
    label: "Search by title, name or username",
    submit: "Search",
    titles: "Films and series",
    profiles: "Profiles",
    hint: "Enter at least two characters to search.",
    empty: "No results found.",
    error: "Search is temporarily unavailable. Please try again.",
    all: "All",
    movie: "Films",
    tv: "Series",
    pages: "Page",
    previous: "Previous",
    next: "Next",
    back: "Back to Discover",
  },
  "pt-BR": {
    title: "Buscar",
    label: "Busque por título, nome ou usuário",
    submit: "Buscar",
    titles: "Filmes e séries",
    profiles: "Perfis",
    hint: "Digite pelo menos dois caracteres para buscar.",
    empty: "Nenhum resultado encontrado.",
    error: "A busca está temporariamente indisponível. Tente novamente.",
    all: "Todos",
    movie: "Filmes",
    tv: "Séries",
    pages: "Página",
    previous: "Anterior",
    next: "Próxima",
    back: "Voltar para Descobrir",
  },
  es: {
    title: "Buscar",
    label: "Busca por título, nombre o usuario",
    submit: "Buscar",
    titles: "Películas y series",
    profiles: "Perfiles",
    hint: "Escribe al menos dos caracteres para buscar.",
    empty: "No se encontraron resultados.",
    error: "La búsqueda no está disponible temporalmente. Inténtalo de nuevo.",
    all: "Todos",
    movie: "Películas",
    tv: "Series",
    pages: "Página",
    previous: "Anterior",
    next: "Siguiente",
    back: "Volver a Descubrir",
  },
};

type Profile = {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
};

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string | string[];
    kind?: string | string[];
    type?: string | string[];
    page?: string | string[];
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const c = copy[locale as keyof typeof copy] || copy.en;
  const kind = query.kind === "profiles" ? "profiles" : "titles";
  const type =
    query.type === "movie" || query.type === "tv" ? query.type : "all";
  const page =
    typeof query.page === "string" &&
    /^[1-9]\d{0,2}$/.test(query.page) &&
    Number(query.page) <= 500
      ? Number(query.page)
      : 1;
  const raw = typeof query.q === "string" ? query.q.trim() : "";
  const term = raw.slice(0, 100);
  const valid = term.length >= 2;
  let titles: Awaited<ReturnType<typeof searchTitles>>["items"] = [];
  let hasNext = false;
  let profiles: Profile[] = [];
  let failed = false;
  if (valid) {
    try {
      if (kind === "titles") {
        const result = await searchTitles(locale, term, type, page);
        titles = result.items;
        hasNext = result.hasNext;
      } else {
        const db = await supabase();
        if (!db) throw new Error("Database unavailable");
        // Escape SQL LIKE wildcards, then quote the value for PostgREST.
        const profileTerm = term.replace(/^@/, "");
        if (profileTerm.length >= 2) {
          const like = profileTerm.replace(/[\\%_]/g, "\\$&");
          const pattern = `"%${like.replace(/[\\"]/g, "\\$&")}%"`;
          const result = await db
            .from("profiles")
            .select("id,handle,display_name,avatar_url")
            .or(`display_name.ilike.${pattern},handle.ilike.${pattern}`)
            .order("handle")
            .range((page - 1) * 20, page * 20);
          if (result.error) throw result.error;
          profiles = (result.data || []).slice(0, 20);
          hasNext = (result.data || []).length > 20 && page < 500;
        }
      }
    } catch {
      failed = true;
    }
  }
  const hasResults =
    kind === "titles" ? titles.length > 0 : profiles.length > 0;
  return (
    <main className={`${container} py-10`}>
      <Link
        href={`/${locale}/discover`}
        className="text-sm text-primary underline underline-offset-4"
      >
        {c.back}
      </Link>
      <h1 className="my-5 font-display text-4xl">{c.title}</h1>
      <form action={`/${locale}/search`} className="max-w-2xl space-y-3">
        <label className="block font-bold" htmlFor="search-query">
          {c.label}
        </label>
        <div className="flex gap-2">
          <Input
            id="search-query"
            name="q"
            type="search"
            defaultValue={term}
            minLength={2}
            maxLength={100}
            required
          />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="type" value={type} />
          <Button type="submit">{c.submit}</Button>
        </div>
      </form>
      <nav
        className="my-7 flex gap-6 border-b border-border"
        aria-label={c.title}
      >
        {(["titles", "profiles"] as const).map((value) => (
          <Link
            key={value}
            aria-current={kind === value ? "page" : undefined}
            className={`border-b-2 pb-3 font-bold ${kind === value ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
            href={`/${locale}/search?${new URLSearchParams({ kind: value, ...(term ? { q: term } : {}) })}`}
          >
            {c[value]}
          </Link>
        ))}
      </nav>
      {kind === "titles" && (
        <nav className="mb-6 flex gap-4 text-sm" aria-label={c.titles}>
          {(["all", "movie", "tv"] as const).map((value) => (
            <Link
              key={value}
              aria-current={type === value ? "page" : undefined}
              className={
                type === value
                  ? "font-bold text-primary"
                  : "text-muted-foreground"
              }
              href={`/${locale}/search?${new URLSearchParams({ kind, type: value, ...(term ? { q: term } : {}) })}`}
            >
              {value === "all" ? c.all : value === "movie" ? c.movie : c.tv}
            </Link>
          ))}
        </nav>
      )}
      {!valid ? (
        <SocialEmpty compact message={c.hint} />
      ) : failed ? (
        <div role="alert">
          <SocialEmpty compact message={c.error} />
        </div>
      ) : !hasResults ? (
        <SocialEmpty compact message={c.empty} />
      ) : kind === "titles" ? (
        <div className="grid grid-cols-2 gap-5 min-[701px]:grid-cols-4 min-[1000px]:grid-cols-6">
          {titles.map((item) => (
            <Card
              key={`${item.media_type}-${item.id}`}
              item={item}
              locale={locale}
            />
          ))}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <Link
                className="block rounded-md border border-border p-4 hover:border-primary"
                href={`/${locale}/profile/${encodeURIComponent(profile.handle)}`}
              >
                <span className="block font-bold">{profile.display_name}</span>
                <span className="text-sm text-muted-foreground">
                  @{profile.handle}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {valid && !failed && (page > 1 || hasNext) && (
        <nav className="mt-8 flex items-center gap-5" aria-label={c.pages}>
          {page > 1 && (
            <Link
              className="text-primary underline"
              href={`/${locale}/search?${new URLSearchParams({ kind, type, q: term, page: String(page - 1) })}`}
            >
              {c.previous}
            </Link>
          )}
          <span>
            {c.pages} {page}
          </span>
          {hasNext && (
            <Link
              className="text-primary underline"
              href={`/${locale}/search?${new URLSearchParams({ kind, type, q: term, page: String(page + 1) })}`}
            >
              {c.next}
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
