import Link from "next/link";
import type { ReactNode } from "react";

import type { Entity } from "@/lib/api/entities";
import { formatCoordinates, primaryAlias } from "@/lib/entity/reading";

import { Minimap } from "./Minimap";

// Âncoras das seções de conexões e de fontes no fim da página.
const CONNECTIONS_ID = "conexoes";
const SOURCES_ID = "fontes";
const MAX_ALIASES = 5;
const MAX_CONNECTIONS = 3;
const MAX_SOURCES = 2;

function Card({ title, children, flush = false }: { title: string; children: ReactNode; flush?: boolean }) {
  return (
    <section className={`overflow-hidden rounded border border-cold-white/10 ${flush ? "" : "p-5"}`}>
      <h2 className={`text-xs tracking-[0.2em] text-gold uppercase ${flush ? "px-5 pt-4" : "mb-3"}`}>{title}</h2>
      {children}
    </section>
  );
}

const moreLink = "mt-3 inline-block text-sm underline decoration-gold/40 underline-offset-4 hover:text-gold";

/**
 * Ficha lateral: onde, outros nomes, conexões e fontes, cada bloco só com dados. O mapa sai daqui quando já
 * ocupa o lugar da capa na abertura.
 */
export function EntityFacts({ entity, showMap }: { entity: Entity; showMap: boolean }) {
  const original = primaryAlias(entity.aliases);
  const aliases = entity.aliases.filter((alias) => alias !== original).map((alias) => alias.alias);
  const coordinates = entity.location?.coordinates;

  return (
    <div className="flex flex-col gap-5">
      {coordinates && (
        <section className="overflow-hidden rounded border border-cold-white/10 bg-space-black">
          {showMap && (
            <Minimap
              coordinates={coordinates}
              label={`Mapa da região de ${entity.name}, em ${formatCoordinates(coordinates)}`}
              height={150}
              maxWidth={400}
            />
          )}
          <div className="px-5 pt-4 pb-5">
            <h2 className="text-xs tracking-[0.2em] text-gold uppercase">Onde</h2>
            <p className="mt-1.5 font-serif text-xl lining-nums">{formatCoordinates(coordinates)}</p>
          </div>
        </section>
      )}

      {aliases.length > 0 && (
        <Card title="Também conhecido como">
          <p className="text-sm leading-[1.8] text-cold-white/85">
            {aliases.slice(0, MAX_ALIASES).join(" · ")}
            {aliases.length > MAX_ALIASES && ` · e mais ${aliases.length - MAX_ALIASES}`}
          </p>
        </Card>
      )}

      {entity.relations.length > 0 && (
        <Card title={`Conexões · ${entity.relations.length}`}>
          <ul className="flex flex-col gap-3">
            {entity.relations.slice(0, MAX_CONNECTIONS).map((relation) => (
              <li key={`${relation.relation_type}-${relation.direction}-${relation.entity.slug}`}>
                <Link href={`/entidade/${relation.entity.slug}`} className="group block">
                  <span className="block text-xs text-cold-white/60">{relation.label ?? relation.relation_type}</span>
                  <span className="font-serif text-xl group-hover:text-gold">{relation.entity.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <a href={`#${CONNECTIONS_ID}`} className={moreLink}>
            {entity.relations.length > MAX_CONNECTIONS ? "Ver todas ↓" : "Continuar a viagem ↓"}
          </a>
        </Card>
      )}

      {entity.sources.length > 0 && (
        <Card title="Fontes">
          <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-cold-white/85">
            {entity.sources.slice(0, MAX_SOURCES).map((source) => (
              <li key={source.id}>
                {source.author_or_institution && <>{source.author_or_institution}, </>}
                <cite>{source.title}</cite>
              </li>
            ))}
          </ul>
          <a href={`#${SOURCES_ID}`} className={moreLink}>
            Ver referências completas ↓
          </a>
        </Card>
      )}
    </div>
  );
}
