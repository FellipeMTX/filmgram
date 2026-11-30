"use client";
import type { Dispatch, RefObject, SetStateAction } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { titleReviewHref } from "@/features/catalog/movie-section-links";
import { TitleReviewContext } from "./TitleReviewContext";
import { CommunityCardEditor, CommunityEditControl } from "./CommunityEditor";
import { FollowReviewAuthor } from "./FollowReviewAuthor";
import { ReviewVideo } from "@/components/ReviewVideo";
import { ReviewRichText } from "@/components/ReviewRichText";
import { FilmgramRating } from "@/components/FilmgramRating";
import { reviewYoutubeId } from "./review-content";
import { mediaTypeLabel } from "./media-type-label";
import { Byline } from "./ReviewPostByline";
import type { ReviewPostProps } from "./review-post-types";

type Labels = { full: string; close: string; title: string };
export function ReviewPostDialog({
  props,
  t,
  lang,
  artwork,
  setFailedArtwork,
  modalContent,
  modalEditorGuard,
  opener,
  card,
  requestClose,
  restoreInline,
  attachModal,
  setOpen,
  open,
}: {
  props: ReviewPostProps;
  t: Labels;
  lang: string;
  artwork: string | null | undefined;
  setFailedArtwork: Dispatch<SetStateAction<string[]>>;
  modalContent: RefObject<HTMLDivElement | null>;
  modalEditorGuard: RefObject<(() => boolean) | null>;
  opener: RefObject<HTMLElement | null>;
  card: RefObject<HTMLElement | null>;
  requestClose: () => boolean;
  restoreInline: () => void;
  attachModal: (node: HTMLDivElement | null) => void;
  setOpen: Dispatch<SetStateAction<boolean>>;
  open: boolean;
}) {
  const { title, titleHref, backdropUrl, trailerUrl, author, date, text } =
    props;
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85" />
      <Dialog.Content
        ref={modalContent}
        data-review-dialog={props.reviewId}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (opener.current?.isConnected
            ? opener.current
            : card.current
          )?.focus();
        }}
        className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-26px)] w-[min(760px,calc(100%-24px))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl focus:outline-none"
      >
        <Dialog.Title className="sr-only">
          {t.full}: {title}
        </Dialog.Title>
        <Dialog.Close
          aria-label={t.close}
          className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-md border border-border bg-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X size={20} />
        </Dialog.Close>
        <div className="max-h-[min(calc(100dvh-26px),760px)] overflow-auto overscroll-contain">
          <Link
            href={titleReviewHref(titleHref, props.reviewId)}
            aria-label={`${t.title}: ${title}`}
            onNavigate={(event) => {
              if (!requestClose()) {
                event.preventDefault();
                return;
              }
              if (props.placement === "title") {
                restoreInline();
                setOpen(false);
              }
            }}
            className="relative flex min-h-[clamp(142px,28vw,245px)] items-end overflow-hidden bg-secondary p-[clamp(14px,3vw,24px)]"
          >
            {artwork && (
              <Image
                src={artwork}
                alt=""
                fill
                unoptimized
                sizes="(max-width: 760px) 95vw, 760px"
                onError={() =>
                  setFailedArtwork((failed) => [...failed, artwork])
                }
                className={
                  artwork === backdropUrl ? "object-cover" : "object-contain"
                }
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 to-transparent" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-widest text-primary">
                {mediaTypeLabel(props.mediaType || "movie", lang)}
                {props.year ? ` · ${props.year}` : ""}
              </p>
              <p className="font-display text-[clamp(28px,4vw,42px)] font-bold">
                {title}
              </p>
            </div>
          </Link>
          {props.mediaType && (
            <TitleReviewContext
              editorGuardRef={modalEditorGuard}
              locale={props.locale}
              mediaType={props.mediaType}
              tmdbId={props.tmdbId}
              reviewId={props.reviewId}
              titleHref={titleHref}
              reuseEditor={
                props.placement === "title" && props.authorId
                  ? { authorId: props.authorId, followed: !!props.followed }
                  : undefined
              }
              selected={(own, data) => (
                <>
                  <div>
                    <Byline
                      author={author}
                      date={date}
                      follow={
                        data?.selectedAuthorId ? (
                          <FollowReviewAuthor
                            authorId={data.selectedAuthorId}
                            userId={data.userId}
                            followed={data.followed.includes(
                              data.selectedAuthorId,
                            )}
                            locale={props.locale}
                          />
                        ) : null
                      }
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    {(own?.id === props.reviewId ? own.rating : props.rating) !=
                      null && (
                      <FilmgramRating
                        value={
                          (own?.id === props.reviewId
                            ? own.rating
                            : props.rating)!
                        }
                        locale={props.locale}
                      />
                    )}
                    <CommunityEditControl reviewId={props.reviewId} />
                  </div>
                  <ReviewRichText
                    content={
                      own?.id === props.reviewId
                        ? own.body_document
                        : props.content
                    }
                    fallback={
                      (own?.id === props.reviewId ? own.body : text) || ""
                    }
                    locale={props.locale}
                    className="mt-3 text-sm leading-[1.55]"
                  />
                  {!reviewYoutubeId(
                    own?.id === props.reviewId
                      ? own.body_document
                      : props.content,
                  ) &&
                    (own?.id === props.reviewId
                      ? own.youtube_video_id
                      : trailerUrl) && (
                      <ReviewVideo
                        url={
                          own?.id === props.reviewId
                            ? `https://www.youtube.com/watch?v=${own.youtube_video_id}`
                            : trailerUrl!
                        }
                        locale={props.locale}
                      />
                    )}
                  {open && <CommunityCardEditor reviewId={props.reviewId} />}
                  <div ref={attachModal} />
                </>
              )}
            />
          )}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
