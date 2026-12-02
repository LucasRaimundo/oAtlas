"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { GlobeMarker } from "@/domain/geography/markers";
import type { Entity } from "@/lib/api/entities";
import { entityDates, entityTypeLabel } from "@/lib/entity/format";
import type { Preview } from "@/lib/entity/preview";

// O painel tem 420 px; no celular a folha ocupa a largura, mas a versão de 480 px já basta para a miniatura.
const COVER_SIZES = "(max-width: 1023px) 320px, 420px";

type Load = { kind: "loading" } | { kind: "ready"; preview: Preview } | { kind: "missing" } | { kind: "failed" };

function usePreview(slug: string, attempt: number): Load {
  const [load, setLoad] = useState<{ key: string; value: Load }>({ key: "", value: { kind: "loading" } });
  const key = `${slug}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/previa/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) return { kind: "missing" } as const;
        if (!response.ok) return { kind: "failed" } as const;
        return { kind: "ready", preview: (await response.json()) as Preview } as const;
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return null;
        console.warn("[globe] prévia indisponível", error);
        return { kind: "failed" } as const;
      })
      .then((value) => {
        if (value) setLoad({ key, value });
      });
    return () => controller.abort();
  }, [slug, key]);

  // Enquanto a resposta desta entidade (e desta tentativa) não chega, mostra o carregamento, não a anterior.
  return load.key === key ? load.value : { kind: "loading" };
}

const typeOf = (entityType: string) => entityTypeLabel(entityType as Entity["entity_type"]);

function Kicker({ entityType, start, end }: { entityType: string; start: number | null; end: number | null }) {
  const dates = entityDates({ entity_type: entityType as Entity["entity_type"], start_year: start, end_year: end });
  return (
    <p className="text-xs font-medium tracking-[0.25em] text-gold">
      <span className="uppercase">{typeOf(entityType)}</span>
      {dates && <span className="tracking-[0.12em]"> · {dates}</span>}
    </p>
  );
}

/**
 * Prévia da entidade escolhida no globo: painel à direita no desktop, folha embaixo no celular, sem esconder o
 * globo. O título do marcador aparece na hora; o resto chega da rota /api/previa.
 */
export function PreviewPanel({ marker, onClose }: { marker: GlobeMarker; onClose: () => void }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const load = usePreview(marker.slug, attempt);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const href = `/entidade/${marker.slug}`;

  // Foco no título ao abrir (sem rolar a página), e a página da entidade já pedida para "Ler a história".
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    router.prefetch(href);
  }, [router, href]);

  const preview = load.kind === "ready" ? load.preview : null;

  return (
    <aside
      aria-labelledby="previa-titulo"
      className="pointer-events-auto absolute inset-x-0 bottom-0 flex max-h-[60vh] flex-col overflow-hidden rounded-t-xl border border-cold-white/10 bg-deep-blue/95 shadow-[0_-16px_48px_rgb(0_0_0/0.45)] backdrop-blur lg:inset-x-auto lg:top-6 lg:right-6 lg:bottom-6 lg:max-h-none lg:w-[420px] lg:rounded-md lg:shadow-[0_24px_64px_rgb(0_0_0/0.5)]"
    >
      <div className="relative flex-none">
        {preview?.cover && (
          <figure className="m-0">
            {/* WebP já otimizado pelo ortelius; next/image o reprocessaria. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview.cover.src}
              srcSet={preview.cover.srcSet}
              sizes={COVER_SIZES}
              alt={preview.cover.alt}
              className="block h-40 w-full bg-space-black object-cover object-[center_25%] lg:h-[260px]"
            />
            <figcaption className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-space-black/80 to-transparent px-4 pt-6 pb-1.5 text-[11px] text-cold-white/75">
              {preview.cover.credit}
            </figcaption>
          </figure>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar prévia"
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-space-black/70 text-cold-white transition-colors hover:bg-space-black focus-visible:outline-2 focus-visible:outline-gold"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div className={`flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-6 pb-6 lg:px-7 ${preview?.cover ? "pt-6" : "pt-16"}`}>
        <Kicker
          entityType={preview?.entity_type ?? marker.entityType}
          start={preview?.start_year ?? null}
          end={preview?.end_year ?? null}
        />
        <h2
          id="previa-titulo"
          ref={titleRef}
          tabIndex={-1}
          className="font-serif text-4xl leading-none font-semibold outline-none lg:text-5xl"
        >
          {marker.name}
        </h2>

        {load.kind === "loading" && (
          <div aria-busy="true" aria-label="Carregando a prévia" className="flex animate-pulse flex-col gap-2">
            <div className="h-4 w-full rounded bg-cold-white/10" />
            <div className="h-4 w-11/12 rounded bg-cold-white/10" />
            <div className="h-4 w-2/3 rounded bg-cold-white/10" />
          </div>
        )}

        {load.kind === "failed" && (
          <div role="alert" className="flex flex-col items-start gap-3 text-sm text-cold-white/85">
            <p>Não foi possível carregar a prévia agora.</p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded border border-gold/60 px-4 py-2 text-gold transition-colors hover:bg-gold/10"
            >
              Tentar de novo
            </button>
          </div>
        )}

        {load.kind === "missing" && (
          <p role="status" className="text-sm text-cold-white/85">
            Esta entidade não está mais publicada.
          </p>
        )}

        {preview && (
          <>
            {preview.summary && <p className="line-clamp-6 text-[15px] leading-relaxed text-cold-white/85">{preview.summary}</p>}
            <ul className="flex flex-wrap gap-2 text-[13px]">
              {preview.first_connection && (
                <li className="rounded-full border border-cold-white/15 px-3 py-1.5">
                  {preview.first_connection.label}{" "}
                  <span className="font-serif text-base">{preview.first_connection.name}</span>
                </li>
              )}
              <li className="rounded-full border border-cold-white/15 px-3 py-1.5 text-cold-white/70">
                {preview.sections} {preview.sections === 1 ? "seção" : "seções"} · {preview.reading_minutes} min
              </li>
            </ul>
          </>
        )}

        {load.kind !== "missing" && (
          <div className="mt-auto flex flex-col gap-2.5 pt-2">
            <Link
              href={href}
              className="flex min-h-12 items-center justify-center rounded bg-gold font-semibold text-space-black transition-colors hover:bg-gold/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cold-white"
            >
              Ler a história →
            </Link>
            {preview && (
              <p className="text-center text-xs text-cold-white/60">
                {preview.sources} {preview.sources === 1 ? "fonte" : "fontes"} · revisado por humanos
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
