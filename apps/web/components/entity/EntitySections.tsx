import type { Section } from "@/lib/api/entities";

import { SectionContent } from "./content/SectionContent";

export function EntitySections({ sections }: { sections: Section[] }) {
  const ordered = sections.toSorted((a, b) => a.position - b.position);
  return ordered.map((section) => (
    // O id é a âncora da navegação por seções.
    <section
      key={section.section_key}
      id={section.section_key}
      aria-labelledby={`${section.section_key}-title`}
      // Rola abaixo da barra superior e, nas telas menores, do sumário recolhido.
      className="mt-14 scroll-mt-32 first:mt-0 xl:scroll-mt-24"
    >
      <h2 id={`${section.section_key}-title`} className="mb-6 font-serif text-4xl leading-tight font-semibold">
        {section.title}
      </h2>
      <SectionContent blocks={section.content} />
    </section>
  ));
}
