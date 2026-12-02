import Link from "next/link";

import { entityTypeLabel, formatPeriod, type Relation } from "@/lib/entity/format";

/** "Continue a viagem": cada relação vira um cartão que leva à página da outra entidade. */
export function EntityRelations({ relations }: { relations: Relation[] }) {
  if (relations.length === 0) return null;
  return (
    <section id="conexoes" aria-labelledby="conexoes-title" className="scroll-mt-20 bg-space-black px-4 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-[1320px]">
        <p className="text-xs tracking-[0.28em] text-gold uppercase">Conexões</p>
        <h2 id="conexoes-title" className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">
          Continue a viagem
        </h2>
        <ul className="mt-10 grid gap-6 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {relations.map((relation) => {
            const period = formatPeriod(relation.start_year, relation.end_year);
            const context = [relation.label ?? relation.relation_type, entityTypeLabel(relation.entity.entity_type)];
            return (
              <li key={`${relation.relation_type}-${relation.direction}-${relation.entity.slug}`}>
                <Link
                  href={`/entidade/${relation.entity.slug}`}
                  className="group flex h-full flex-col rounded border border-cold-white/10 bg-deep-blue p-7 transition-colors hover:border-gold/60"
                >
                  <span className="text-xs tracking-[0.2em] text-gold uppercase">
                    {context.join(" · ")}
                    {period && <span className="tracking-[0.08em] normal-case"> · {period}</span>}
                  </span>
                  <span className="mt-3 font-serif text-3xl leading-tight group-hover:text-gold">
                    {relation.entity.name}
                  </span>
                  {relation.description && (
                    <span className="mt-2 line-clamp-2 text-sm text-cold-white/70 italic">{relation.description}</span>
                  )}
                  {relation.entity.summary && (
                    <span className="mt-3 line-clamp-3 text-[0.9375rem] leading-relaxed text-cold-white/75">
                      {relation.entity.summary}
                    </span>
                  )}
                  <span aria-hidden="true" className="mt-auto pt-5 text-sm text-gold">
                    Abrir →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
