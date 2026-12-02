import type { Entity } from "@/lib/api/entities";

import { READING_START_ID } from "./EntityHeader";
import { EntityFacts } from "./EntityFacts";
import { EntityIntroduction } from "./EntityIntroduction";
import { EntityRelations } from "./EntityRelations";
import { EntitySections } from "./EntitySections";
import { EntitySources } from "./EntitySources";
import { SectionNav, type NavItem } from "./SectionNav";

// Com uma seção só, o sumário não ajuda a navegar.
const MIN_SECTIONS_FOR_NAV = 2;

/**
 * Corpo em três colunas no desktop (sumário · texto · ficha), duas entre 1024 e 1280 px (texto · ficha, sumário
 * recolhível) e uma no celular. A ordem no HTML é a do celular: a ficha vem antes do texto.
 */
export function EntityBody({ entity }: { entity: Entity }) {
  const navItems: NavItem[] = entity.sections
    .toSorted((a, b) => a.position - b.position)
    .map((section) => ({ id: section.section_key, title: section.title }));
  const hasNav = navItems.length >= MIN_SECTIONS_FOR_NAV;

  return (
    <div className="border-t border-cold-white/10">
      <div className="mx-auto grid max-w-[1320px] gap-x-14 px-4 pb-24 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[200px_minmax(0,680px)_320px] xl:justify-between">
        {hasNav && (
          <div className="hidden pt-14 xl:col-start-1 xl:row-start-1 xl:block">
            <SectionNav items={navItems} variant="sidebar" />
          </div>
        )}
        <aside aria-label="Ficha" className="pt-10 lg:col-start-2 lg:row-start-1 lg:pt-14 xl:col-start-3">
          {/* Fixa ao rolar; se não couber na tela, rola por dentro (sem barra visível) em vez de esconder o fim. */}
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:[scrollbar-width:none]">
            <EntityFacts entity={entity} showMap={entity.cover !== null} />
          </div>
        </aside>
        <div className="min-w-0 pt-10 lg:col-start-1 lg:row-start-1 lg:pt-14 xl:col-start-2">
          {/* Fica fixo ao rolar: precisa ser filho direto da coluna do texto, que é alta o bastante. */}
          {hasNav && <SectionNav items={navItems} variant="collapsible" />}
          <div id={READING_START_ID} className="scroll-mt-32 pt-8 xl:scroll-mt-24 xl:pt-0">
            <EntityIntroduction description={entity.description} />
            <div className={entity.description ? "mt-14" : undefined}>
              <EntitySections sections={entity.sections} />
            </div>
            <EntityRelations relations={entity.relations} />
            <EntitySources sources={entity.sources} />
          </div>
        </div>
      </div>
    </div>
  );
}
