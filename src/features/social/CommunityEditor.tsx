"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { RichReviewEditor, overflowLegacyVideo } from "./RichReviewEditor";
import { parseReviewContent } from "./review-content";
import { FilmgramRatingPicker } from "@/components/FilmgramRating";
import { messages } from "@/i18n/messages";
import { loadOwnReviewVersion, submitReviewFromModal } from "./actions";
import { SignInPanel } from "@/features/auth/SignInPanel";
import { Dialog } from "radix-ui";
import { Pencil, Trash2 } from "lucide-react";
import { deleteOwnReview } from "./delete-own-review";
import type { loadTitleReviewContext } from "./title-review-context";

type Own = Awaited<ReturnType<typeof loadTitleReviewContext>>["own"];
export type EditorContext = {
  own: Own;
  editingTrigger: HTMLElement | null;
  setEditingTrigger: (trigger: HTMLElement | null) => void;
  locale: string;
  mediaType: "movie" | "tv";
  tmdbId: number;
  userId: string | null;
  next: string;
  refresh: () => Promise<void>;
  onDeleted: (id: string) => Promise<void>;
  guardRef: React.MutableRefObject<(() => boolean) | null>;
  registerGuard: (guard: (() => boolean) | null) => void;
};
export const CommunityEditorContext = createContext<EditorContext | null>(null);
export const useCommunityEditor = () => useContext(CommunityEditorContext);
const draftKey = (userId: string | null, mediaType: string, tmdbId: number) =>
  `filmgram-review-draft:${userId}:${mediaType}:${tmdbId}`;

export function useRestoreReviewDraft(
  userId: string | null,
  mediaType: string,
  tmdbId: number,
  ready: boolean,
  scope: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!userId || !ready) return;
    try {
      if (!sessionStorage.getItem(draftKey(userId, mediaType, tmdbId))) return;
      scope.current
        ?.querySelector<HTMLButtonElement>("[data-review-open]")
        ?.click();
    } catch {}
  }, [userId, mediaType, tmdbId, ready, scope]);
}

export function CommunityEditControl({ reviewId }: { reviewId: string }) {
  const ctx = useCommunityEditor();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  if (!ctx || ctx.own?.id !== reviewId) return null;
  const label =
    ctx.locale === "pt-BR"
      ? "Editar minha resenha"
      : ctx.locale === "es"
        ? "Editar mi reseña"
        : "Edit my review";
  const remove =
    ctx.locale === "pt-BR"
      ? "Excluir resenha"
      : ctx.locale === "es"
        ? "Eliminar reseña"
        : "Delete review";
  const confirm =
    ctx.locale === "pt-BR"
      ? "Excluir esta resenha?"
      : ctx.locale === "es"
        ? "¿Eliminar esta reseña?"
        : "Delete this review?";
  const cancel = ctx.locale === "en" ? "Cancel" : "Cancelar";
  const failed =
    ctx.locale === "pt-BR"
      ? "Não foi possível excluir. Tente novamente."
      : ctx.locale === "es"
        ? "No se pudo eliminar. Inténtalo de nuevo."
        : "Could not delete. Please try again.";
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        data-review-open
        onClick={(event) => ctx.setEditingTrigger(event.currentTarget)}
      >
        <Pencil size={16} />
      </Button>
      <Dialog.Root
        open={confirming}
        onOpenChange={(open) => {
          if (!pending) {
            setConfirming(open);
            setError(false);
          }
        }}
      >
        <Dialog.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={remove}
          >
            <Trash2 size={16} />
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
          <Dialog.Content
            className="fixed top-1/2 left-1/2 z-[60] w-[min(420px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border border-border bg-card p-5 shadow-xl"
            aria-describedby={undefined}
          >
            <Dialog.Title className="text-lg font-bold">{confirm}</Dialog.Title>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {failed}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={pending}>
                  {cancel}
                </Button>
              </Dialog.Close>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={async () => {
                  setPending(true);
                  setError(false);
                  try {
                    await deleteOwnReview(reviewId);
                    await ctx.onDeleted(reviewId);
                    setConfirming(false);
                  } catch {
                    setError(true);
                  } finally {
                    setPending(false);
                  }
                }}
              >
                {remove}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

export function CommunityCardEditor({ reviewId }: { reviewId: string }) {
  const ctx = useCommunityEditor();
  return ctx?.own?.id === reviewId ? <CommunityEditor /> : null;
}

export function CommunityEditor() {
  const ctx = useCommunityEditor();
  const [error, setError] = useState<"conflict" | "failed" | null>(null);
  const baseVersion = useRef<string | null>(null);
  const baseReviewId = useRef<string | null>(null);
  const rebased = useRef(false);
  const [saving, setSaving] = useState(false);
  const [legacyVideo, setLegacyVideo] = useState<string | null>(null);
  const [document, setDocument] =
    useState<Parameters<typeof RichReviewEditor>[0]["document"]>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const initialDocument = useRef<string | null>(null);
  const documentRef = useRef<string | null>(null);
  const restored = useRef(false);
  const [restoredDraft, setRestoredDraft] = useState<
    | {
        rating: string;
        document: Parameters<typeof RichReviewEditor>[0]["document"];
        reviewId: string | null;
        expectedUpdatedAt?: string | null;
        legacyVideo?: string | null;
      }
    | null
    | undefined
  >(undefined);
  const trigger = ctx?.editingTrigger;
  const user = ctx?.userId;
  const type = ctx?.mediaType;
  const titleId = ctx?.tmdbId;
  const ownId = ctx?.own?.id;
  const readOwnAtOpen = useEffectEvent(() => ctx?.own);
  useEffect(() => {
    if (!trigger || !type || titleId == null) return;
    const original = readOwnAtOpen();
    let draft = null;
    try {
      const value = sessionStorage.getItem(
        draftKey(user || null, type, titleId),
      );
      const saved = value ? JSON.parse(value) : null;
      if (saved && typeof saved === "object" && "reviewId" in saved)
        draft = saved;
    } catch {}
    baseVersion.current = draft
      ? (draft.expectedUpdatedAt ?? null)
      : (original?.updated_at ?? null);
    baseReviewId.current = draft ? (draft.reviewId ?? null) : (ownId ?? null);
    // Restore the browser-only draft before mounting the editor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLegacyVideo(
      draft
        ? (draft.legacyVideo ?? null)
        : overflowLegacyVideo(
            parseReviewContent(original?.body_document),
            original?.youtube_video_id ?? null,
          ),
    );
    rebased.current = false;
    restored.current = !!draft;
    setRestoredDraft(draft);
  }, [trigger, user, type, titleId, ownId]);
  useEffect(() => {
    if (!ctx?.editingTrigger) {
      initialDocument.current = null;
      documentRef.current = null;
      return;
    }
    const close = () => {
      if (saving) {
        return false;
      }
      const form = formRef.current;
      if (!form) return true;
      const rating = new FormData(form).get("rating")?.toString() ?? "";
      const changed =
        restored.current ||
        rating !== (ctx.own?.rating == null ? "" : String(ctx.own.rating)) ||
        (initialDocument.current !== null &&
          documentRef.current !== initialDocument.current);
      const prompt =
        ctx.locale === "pt-BR"
          ? "Descartar alterações?"
          : ctx.locale === "es"
            ? "¿Descartar los cambios?"
            : "Discard changes?";
      if (changed && !window.confirm(prompt)) {
        return false;
      }
      const trigger = ctx.editingTrigger;
      try {
        sessionStorage.removeItem(
          draftKey(ctx.userId, ctx.mediaType, ctx.tmdbId),
        );
      } catch {}
      restored.current = false;
      setRestoredDraft(undefined);
      ctx.registerGuard(null);
      ctx.setEditingTrigger(null);
      requestAnimationFrame(() => {
        if (trigger?.isConnected) trigger.focus();
      });
      return true;
    };
    ctx.registerGuard(close);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const form = formRef.current;
      if (!form) return;
      const rating = new FormData(form).get("rating")?.toString() ?? "";
      if (
        saving ||
        restored.current ||
        rating !== (ctx.own?.rating == null ? "" : String(ctx.own.rating)) ||
        (initialDocument.current !== null &&
          documentRef.current !== initialDocument.current)
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const navigate = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a[href]");
      if (
        !link ||
        link.closest("[data-review-editor]") ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        link.getAttribute("target") === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      if (!close()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.document.addEventListener("click", navigate, true);
    return () => {
      if (ctx.guardRef.current === close) ctx.registerGuard(null);
      window.removeEventListener("beforeunload", beforeUnload);
      window.document.removeEventListener("click", navigate, true);
    };
  }, [ctx, saving]);
  if (!ctx || !ctx.editingTrigger) return null;
  if (restoredDraft === undefined) return null;
  const {
    own,
    locale,
    mediaType,
    tmdbId,
    userId,
    next,
    refresh,
    setEditingTrigger,
  } = ctx;
  const t = messages(locale);
  if (!userId)
    return (
      <SignInPanel locale={locale} next={next} context="title-review" compact />
    );
  return (
    <form
      ref={formRef}
      data-review-editor
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.currentTarget.closest('[role="dialog"]')
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        ctx.guardRef.current?.();
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        const form = new FormData(event.currentTarget);
        form.set("body_document", JSON.stringify(document));
        if (legacyVideo)
          form.set("youtube", `https://www.youtube.com/watch?v=${legacyVideo}`);
        if (baseReviewId.current) form.set("review_id", baseReviewId.current);
        else form.delete("review_id");
        form.set("expected_updated_at", baseVersion.current ?? "");
        setSaving(true);
        setError(null);
        try {
          const result =
            restoredDraft &&
            !rebased.current &&
            baseReviewId.current !== (own?.id ?? null)
              ? { conflict: true }
              : await submitReviewFromModal(form);
          if (result.conflict) {
            try {
              sessionStorage.setItem(
                draftKey(userId, mediaType, tmdbId),
                JSON.stringify({
                  rating: String(form.get("rating") ?? ""),
                  document,
                  reviewId: baseReviewId.current,
                  expectedUpdatedAt: baseVersion.current,
                  legacyVideo,
                }),
              );
            } catch {}
            restored.current = true;
            setError("conflict");
            return;
          }
          try {
            sessionStorage.removeItem(draftKey(userId, mediaType, tmdbId));
          } catch {}
          restored.current = false;
          setRestoredDraft(undefined);
          setEditingTrigger(null);
          await refresh().catch(() => {});
        } catch {
          setError("failed");
        } finally {
          setSaving(false);
        }
      }}
      className="space-y-3 rounded-lg border border-primary/50 bg-background p-3"
      onChange={() => {
        if (
          !formRef.current ||
          !documentRef.current ||
          !initialDocument.current
        )
          return;
        const rating =
          new FormData(formRef.current).get("rating")?.toString() ?? "";
        if (
          !restored.current &&
          rating === (own?.rating == null ? "" : String(own.rating)) &&
          documentRef.current === initialDocument.current
        ) {
          try {
            sessionStorage.removeItem(draftKey(userId, mediaType, tmdbId));
          } catch {}
          return;
        }
        try {
          sessionStorage.setItem(
            draftKey(userId, mediaType, tmdbId),
            JSON.stringify({
              rating,
              document: JSON.parse(documentRef.current),
              reviewId: baseReviewId.current,
              expectedUpdatedAt: baseVersion.current,
              legacyVideo,
            }),
          );
        } catch {}
      }}
    >
      <input type="hidden" name="media_type" value={mediaType} />
      <input type="hidden" name="tmdb_id" value={tmdbId} />
      <fieldset className="space-y-2 text-sm font-bold">
        <legend>{t.yourRating}</legend>
        <FilmgramRatingPicker
          defaultValue={
            restoredDraft?.rating ??
            (own?.rating == null ? "" : String(own.rating))
          }
        />
      </fieldset>
      <div className="space-y-1">
        <p className="text-sm font-bold">{t.writeReview}</p>
        <RichReviewEditor
          locale={locale}
          body={own?.body || ""}
          document={
            restoredDraft?.document ?? parseReviewContent(own?.body_document)
          }
          video={
            restoredDraft || legacyVideo ? null : own?.youtube_video_id || null
          }
          onChange={(value) => {
            const serialized = JSON.stringify(value);
            if (initialDocument.current === null) {
              initialDocument.current = serialized;
              requestAnimationFrame(() =>
                formRef.current
                  ?.querySelector<HTMLElement>('[role="textbox"]')
                  ?.focus(),
              );
            }
            documentRef.current = serialized;
            setDocument(value);
            const rating = formRef.current
              ? (new FormData(formRef.current).get("rating")?.toString() ?? "")
              : "";
            if (
              restored.current ||
              serialized !== initialDocument.current ||
              rating !== (own?.rating == null ? "" : String(own.rating))
            ) {
              try {
                sessionStorage.setItem(
                  draftKey(userId, mediaType, tmdbId),
                  JSON.stringify({
                    rating,
                    document: value,
                    reviewId: baseReviewId.current,
                    expectedUpdatedAt: baseVersion.current,
                    legacyVideo,
                  }),
                );
              } catch {}
            } else {
              try {
                sessionStorage.removeItem(draftKey(userId, mediaType, tmdbId));
              } catch {}
            }
          }}
        />
      </div>
      {legacyVideo && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span>
            {locale === "pt-BR"
              ? "Vídeo anexado"
              : locale === "es"
                ? "Vídeo adjunto"
                : "Attached video"}
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setLegacyVideo(null);
              restored.current = true;
              const rating = formRef.current
                ? String(new FormData(formRef.current).get("rating") ?? "")
                : "";
              try {
                sessionStorage.setItem(
                  draftKey(userId, mediaType, tmdbId),
                  JSON.stringify({
                    rating,
                    document,
                    reviewId: baseReviewId.current,
                    expectedUpdatedAt: baseVersion.current,
                    legacyVideo: null,
                  }),
                );
              } catch {}
            }}
          >
            {locale === "pt-BR"
              ? "Remover vídeo"
              : locale === "es"
                ? "Quitar vídeo"
                : "Remove video"}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => ctx.guardRef.current?.()}
          disabled={saving}
        >
          {locale === "en" ? "Cancel" : "Cancelar"}
        </Button>
        <Button type="submit" disabled={saving || !document}>
          {t.publish}
        </Button>
      </div>
      {error && (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>
            {error === "conflict"
              ? locale === "pt-BR"
                ? "Esta resenha mudou em outra sessão. Seu rascunho foi preservado. Para substituir a versão atual, confirme abaixo e publique novamente."
                : locale === "es"
                  ? "Esta reseña cambió en otra sesión. Se conservó tu borrador. Para reemplazar la versión actual, confirma abajo y publica de nuevo."
                  : "This review changed in another session. Your draft was preserved. To replace the current version, confirm below and publish again."
              : locale === "pt-BR"
                ? "Não foi possível salvar. Tente novamente."
                : locale === "es"
                  ? "No se pudo guardar. Inténtalo de nuevo."
                  : "Could not save. Please try again."}
          </p>
          {error === "conflict" && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  const current = await loadOwnReviewVersion(mediaType, tmdbId);
                  rebased.current = true;
                  baseReviewId.current = current?.id ?? null;
                  baseVersion.current = current?.updated_at ?? null;
                  const rating = formRef.current
                    ? String(new FormData(formRef.current).get("rating") ?? "")
                    : "";
                  try {
                    sessionStorage.setItem(
                      draftKey(userId, mediaType, tmdbId),
                      JSON.stringify({
                        rating,
                        document,
                        reviewId: baseReviewId.current,
                        expectedUpdatedAt: baseVersion.current,
                        legacyVideo,
                      }),
                    );
                  } catch {}
                  setRestoredDraft({
                    rating,
                    document,
                    reviewId: baseReviewId.current,
                    expectedUpdatedAt: baseVersion.current,
                    legacyVideo,
                  });
                  setError(null);
                } catch {
                  setError("failed");
                } finally {
                  setSaving(false);
                }
              }}
            >
              {locale === "pt-BR"
                ? "Usar meu rascunho sobre a versão atual"
                : locale === "es"
                  ? "Usar mi borrador sobre la versión actual"
                  : "Use my draft over the current version"}
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
