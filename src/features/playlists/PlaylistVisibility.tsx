"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { setPlaylistVisibility } from "./playlist-detail-actions";

const copy = {
  en: {
    public: "Make public",
    private: "Make private",
    pending: "Saving…",
    failed: "Could not update visibility. Try again.",
    conflict: "This playlist changed. Refresh and try again.",
  },

  "pt-BR": {
    public: "Tornar pública",
    private: "Tornar privada",
    pending: "Salvando…",
    failed: "Não foi possível alterar a visibilidade. Tente novamente.",
    conflict: "Esta playlist mudou. Atualize a página e tente novamente.",
  },

  es: {
    public: "Hacer pública",
    private: "Hacer privada",
    pending: "Guardando…",
    failed: "No se pudo cambiar la visibilidad. Inténtalo de nuevo.",
    conflict: "Esta lista cambió. Actualiza la página e inténtalo de nuevo.",
  },
};

export function PlaylistVisibility({
  locale,
  id,
  isPublic,
}: {
  locale: string;
  id: string;
  isPublic: boolean;
}) {
  const [state, action, pending] = useActionState(setPlaylistVisibility, {});

  const t = copy[locale as keyof typeof copy] || copy.en;

  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="playlist_id" value={id} />

      <input type="hidden" name="expected_public" value={String(isPublic)} />

      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? t.pending : isPublic ? t.private : t.public}
      </Button>

      {state.error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t[state.error]}
        </p>
      )}
    </form>
  );
}
