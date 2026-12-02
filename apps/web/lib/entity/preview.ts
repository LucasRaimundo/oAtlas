import type { Entity } from "@/lib/api/entities";

import { coverSources } from "./cover";
import { readingMinutes } from "./reading";

/** O que o cartão de prévia do globo mostra: um recorte da entidade, sem seções nem texto longo. */
export type Preview = {
  slug: string;
  name: string;
  entity_type: Entity["entity_type"];
  start_year: number | null;
  end_year: number | null;
  summary: string | null;
  cover: { src: string; srcSet: string; alt: string; credit: string } | null;
  first_connection: { label: string; name: string } | null;
  sections: number;
  reading_minutes: number;
  sources: number;
};

export function toPreview(entity: Entity): Preview {
  const sources = entity.cover && coverSources(entity.cover);
  const relation = entity.relations[0];
  return {
    slug: entity.slug,
    name: entity.name,
    entity_type: entity.entity_type,
    start_year: entity.start_year,
    end_year: entity.end_year,
    summary: entity.summary,
    cover:
      entity.cover && sources
        ? {
            ...sources,
            alt: entity.cover.alt_text,
            credit: `${entity.cover.author} · ${entity.cover.license.label}`,
          }
        : null,
    first_connection: relation
      ? { label: relation.label ?? relation.relation_type, name: relation.entity.name }
      : null,
    sections: entity.sections.length,
    reading_minutes: readingMinutes(entity),
    sources: entity.sources.length,
  };
}
