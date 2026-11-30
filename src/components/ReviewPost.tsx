"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "radix-ui";
import {
  CommunityEditControl,
  CommunityCardEditor,
  useCommunityEditor,
} from "@/features/social/CommunityEditor";
import { FollowReviewAuthor } from "@/features/social/FollowReviewAuthor";
import { ReviewVideo } from "@/components/ReviewVideo";
import { ReviewRichText } from "@/components/ReviewRichText";
import { FilmgramRating } from "@/components/FilmgramRating";
import { reviewYoutubeId } from "@/features/social/review-content";

import { ReviewPostModal } from "@/features/social/review-post-modal";
import { useFollowRefresh } from "@/features/social/useFollowRefresh";

import type { ReviewPostProps } from "@/features/social/review-post-types";
export type { ReviewPostProps } from "@/features/social/review-post-types";
import { Byline } from "@/features/social/ReviewPostByline";
import { ReviewPostDialog } from "@/features/social/ReviewPostDialog";
import { useReviewInteractionHost } from "@/features/social/useReviewInteractionHost";
import { mediaTypeLabel } from "@/features/social/media-type-label";
const labels = {
  en: {
    more: "Read more",
    less: "Show less",
    title: "View title",
    close: "Close full review",
    full: "Full review",
    open: "Open review",
  },
  "pt-BR": {
    more: "Ver mais",
    less: "Ver menos",
    title: "Ver ficha",
    close: "Fechar resenha completa",
    full: "Resenha completa",
    open: "Abrir resenha",
  },
  es: {
    more: "Ver más",
    less: "Ver menos",
    title: "Ver ficha",
    close: "Cerrar reseña completa",
    full: "Reseña completa",
    open: "Abrir reseña",
  },
};

function Heading({
  title,
  year,
  rating,
  titleHref,
  placement,
  mediaType,
  locale,
}: Pick<
  ReviewPostProps,
  | "title"
  | "year"
  | "rating"
  | "titleHref"
  | "placement"
  | "mediaType"
  | "locale"
>) {
  const meta = mediaTypeLabel(mediaType || "movie", locale);
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      {placement !== "title" && (
        <div>
          <Link
            href={titleHref}
            className="font-display text-[clamp(23px,4vw,32px)] leading-tight font-bold hover:text-primary"
          >
            {title}
          </Link>
          <div className="text-xs text-muted-foreground">
            {mediaType ? meta : ""}
            {year ? ` · ${year}` : ""}
          </div>
        </div>
      )}
      {rating != null && (
        <FilmgramRating value={rating} locale={locale} className="text-sm" />
      )}
    </div>
  );
}

/** Shared card and full review. The interaction subtree keeps its state when moved into the dialog. */
export function ReviewPost(props: ReviewPostProps) {
  const {
    author,
    date,
    text,
    title,
    backdropUrl,
    posterUrl,
    trailerUrl,
    interaction,
  } = props;
  const lang =
    props.locale === "pt-BR" || props.locale === "es" ? props.locale : "en";
  const t = labels[lang];
  const movieReview =
    props.placement === "title" && props.mediaType === "movie";
  const [failedArtwork, setFailedArtwork] = useState<string[]>([]);
  const artwork = [backdropUrl, posterUrl].find(
    (url) => url && !failedArtwork.includes(url),
  );
  const copyRef = useRef<HTMLDivElement>(null);
  const modalContent = useRef<HTMLDivElement>(null);
  const modalEditorGuard = useRef<(() => boolean) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  useFollowRefresh(open);
  const communityEditor = useCommunityEditor();
  const editingThisCard =
    !!communityEditor?.editingTrigger &&
    communityEditor.own?.id === props.reviewId;
  const [mode, setMode] = useState<"read" | "discussion">("read");
  const [overflow, setOverflow] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { inlineHost, attachModal, restoreInline, interactionContainer } =
    useReviewInteractionHost(open);

  useEffect(() => {
    const node = copyRef.current;
    if (!node) return;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
      setOverflow(node.scrollHeight > lineHeight * 6 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    document.fonts.ready.then(measure);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [text]);

  const requestClose = () => {
    const guard =
      modalEditorGuard.current ||
      (editingThisCard ? communityEditor?.guardRef.current : null);
    return guard ? guard() : true;
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !requestClose()) return;
        if (!nextOpen) restoreInline();
        setOpen(nextOpen);
      }}
    >
      {/* The card accepts pointer clicks; the equivalent button below provides keyboard access. */}
      <article
        id={`review-${props.reviewId}`}
        data-review-id={props.reviewId}
        ref={card}
        tabIndex={-1}
        onClick={(event) => {
          const target = event.target;
          if (
            !(target instanceof Element) ||
            target.closest(
              "a,button,input,textarea,select,label,[contenteditable=true]",
            )
          )
            return;
          if (editingThisCard || window.getSelection()?.toString()) return;
          opener.current = card.current;
          setMode("read");
          setOpen(true);
        }}
        className={
          movieReview
            ? "min-w-0 cursor-pointer border-b border-border py-4 [overflow-wrap:anywhere]"
            : "min-w-0 cursor-pointer rounded-xl border border-border bg-card p-[clamp(12px,2.5vw,20px)] [overflow-wrap:anywhere]"
        }
      >
        {(!artwork || props.placement === "title") && (
          <button
            type="button"
            disabled={editingThisCard}
            className="sr-only focus:not-sr-only focus:mb-3 focus:rounded focus:outline-2 focus:outline-primary"
            onClick={(event) => {
              opener.current = event.currentTarget;
              setMode("read");
              setOpen(true);
            }}
          >
            {t.open}: {title}
          </button>
        )}
        <div
          className={
            movieReview
              ? "mb-3 flex items-center gap-2 sm:gap-3"
              : "mb-3 flex items-start gap-3"
          }
        >
          <Byline
            author={author}
            date={date}
            stackedDate={movieReview}
            follow={
              props.placement === "title" && props.authorId ? (
                <FollowReviewAuthor
                  authorId={props.authorId}
                  userId={props.viewerId || null}
                  followed={!!props.followed}
                  locale={props.locale}
                />
              ) : null
            }
          />
          {props.placement === "title" && (
            <CommunityEditControl reviewId={props.reviewId} />
          )}
          {movieReview && props.rating != null && (
            <FilmgramRating
              value={props.rating}
              locale={props.locale}
              className="shrink-0 text-lg text-primary"
            />
          )}
        </div>
        {!movieReview && <Heading {...props} />}
        {artwork && props.placement !== "title" && (
          <button
            type="button"
            aria-label={`${t.open}: ${title}`}
            onClick={(event) => {
              opener.current = event.currentTarget;
              setMode("read");
              setOpen(true);
            }}
            className="relative block w-full aspect-[16/8.75] max-h-[390px] overflow-hidden rounded-lg bg-secondary"
          >
            <Image
              src={artwork}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 680px) 95vw, 680px"
              onError={() => setFailedArtwork((failed) => [...failed, artwork])}
              className={
                artwork === backdropUrl
                  ? "object-cover transition hover:brightness-110"
                  : "object-contain"
              }
            />
          </button>
        )}
        <div className="relative mt-3 mb-4 text-sm">
          <div
            ref={copyRef}
            aria-hidden={expanded}
            className={`${expanded ? "invisible absolute w-full" : ""} line-clamp-6 whitespace-pre-line leading-[1.55]`}
          >
            <ReviewRichText
              content={props.content}
              fallback={text}
              locale={props.locale}
              showMedia={false}
              showLinks={!overflow}
            />
          </div>
          {expanded && (
            <ReviewRichText
              content={props.content}
              fallback={text}
              locale={props.locale}
              showMedia={false}
              className="leading-[1.55]"
            />
          )}
          {overflow && props.placement === "title" && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
              className="mt-1 font-bold text-primary hover:underline"
            >
              {expanded ? t.less : t.more}
            </button>
          )}
          {overflow && props.placement !== "title" && (
            <Dialog.Trigger asChild>
              <button
                onClick={(event) => {
                  setMode("read");
                  opener.current = event.currentTarget;
                }}
                type="button"
                className="mt-1 font-bold text-primary hover:underline"
              >
                {t.more}
              </button>
            </Dialog.Trigger>
          )}
        </div>
        {props.placement === "title" &&
          (reviewYoutubeId(props.content) || trailerUrl) && (
            <ReviewVideo
              url={
                reviewYoutubeId(props.content)
                  ? `https://www.youtube.com/watch?v=${reviewYoutubeId(props.content)}`
                  : trailerUrl!
              }
              locale={props.locale}
            />
          )}
        {props.placement === "title" && !open && (
          <CommunityCardEditor reviewId={props.reviewId} />
        )}
        <div ref={inlineHost} />
      </article>
      {interactionContainer &&
        createPortal(
          <ReviewPostModal.Provider
            value={{
              open,
              mode,
              feed: props.placement !== "title",
              openDiscussion: (button) => {
                if (editingThisCard) return;
                opener.current = button;
                setMode("discussion");
                setOpen(true);
              },
            }}
          >
            {interaction}
          </ReviewPostModal.Provider>,
          interactionContainer,
        )}
      <ReviewPostDialog
        props={props}
        t={t}
        lang={lang}
        artwork={artwork}
        setFailedArtwork={setFailedArtwork}
        modalContent={modalContent}
        modalEditorGuard={modalEditorGuard}
        opener={opener}
        card={card}
        requestClose={requestClose}
        restoreInline={restoreInline}
        attachModal={attachModal}
        setOpen={setOpen}
        open={open}
      />
    </Dialog.Root>
  );
}
