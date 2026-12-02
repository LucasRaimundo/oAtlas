import Link from "next/link";

import type { Entity } from "@/lib/api/entities";
import { entityDates, entityTypeLabel } from "@/lib/entity/format";
import { formatCoordinates, primaryAlias, readingMinutes } from "@/lib/entity/reading";

import { EntityCover } from "./EntityCover";
import { Minimap } from "./Minimap";

/** Âncora do início da leitura: a introdução ou, sem ela, a primeira seção. */
export const READING_START_ID = "leitura";

/**
 * Abertura dividida: identidade e chamada à esquerda, capa emoldurada à direita. Sem capa, o mapa da região ocupa
 * o lugar; sem capa e sem localização, uma coluna só.
 */
export function EntityHeader({ entity }: { entity: Entity }) {
  const dates = entityDates(entity);
  const originalName = primaryAlias(entity.aliases);
  const hasVisual = entity.cover !== null || entity.location !== null;
  return (
    <header className="mx-auto flex max-w-[1320px] flex-col gap-10 px-4 pt-12 pb-14 sm:px-8 lg:flex-row lg:items-center lg:gap-14 lg:pt-16">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-[0.28em] text-gold sm:text-sm">
          <span className="uppercase">{entityTypeLabel(entity.entity_type)}</span>
          {dates && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">, </span>
              <span className="tracking-[0.12em]">{dates}</span>
            </>
          )}
        </p>
        <h1 className="mt-4 font-serif text-5xl leading-[0.95] font-semibold text-balance sm:text-7xl lg:text-8xl">
          {entity.name}
        </h1>
        {originalName && (
          <p lang={originalName.language_code ?? undefined} className="mt-3 font-serif text-xl text-cold-white/75 italic sm:text-2xl">
            {originalName.alias}
          </p>
        )}
        {entity.summary && (
          // Sem capa e sem mapa, a abertura é uma coluna só: o resumo pode ocupar mais da linha.
          <p
            className={`mt-7 text-lg leading-relaxed text-cold-white/90 sm:text-[1.1875rem] ${
              hasVisual ? "max-w-[36rem]" : "max-w-[46rem]"
            }`}
          >
            {entity.summary}
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          {entity.location && (
            <Link
              href={`/?entidade=${encodeURIComponent(entity.slug)}`}
              className="inline-flex min-h-11 items-center rounded border border-gold px-5 text-sm text-gold transition-colors hover:bg-gold/10"
            >
              Ver no globo
            </Link>
          )}
          <a
            href={`#${READING_START_ID}`}
            className="inline-flex min-h-11 items-center rounded border border-cold-white/20 px-5 text-sm transition-colors hover:border-gold hover:text-gold"
          >
            Começar a leitura · {readingMinutes(entity)} min
          </a>
        </div>
      </div>
      {entity.cover ? (
        <div className="min-w-0 lg:flex-1">
          <EntityCover cover={entity.cover} />
        </div>
      ) : (
        entity.location && (
          <figure className="m-0 min-w-0 lg:flex-1">
            <Minimap
              coordinates={entity.location.coordinates}
              label={`Mapa da região de ${entity.name}`}
              height={416}
              maxWidth={640}
              scale={2}
              className="rounded border border-cold-white/10"
            />
            <figcaption className="mt-3 text-sm text-cold-white/70">
              {formatCoordinates(entity.location.coordinates)}
            </figcaption>
          </figure>
        )
      )}
    </header>
  );
}
