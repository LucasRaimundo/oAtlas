import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Entity, Section } from "@/lib/api/entities";
import type { Relation, Source } from "@/lib/entity/format";

import { EntityBody } from "../EntityBody";
import { EntityFacts } from "../EntityFacts";
import { EntityHeader } from "../EntityHeader";
import { EntityIntroduction } from "../EntityIntroduction";
import { EntityRelations } from "../EntityRelations";
import { EntitySections } from "../EntitySections";
import { EntitySources } from "../EntitySources";

const entity: Entity = {
  id: "1",
  slug: "virgilio",
  name: "Virgílio",
  entity_type: "person",
  summary: "Poeta romano.",
  description: "Nasceu perto de Mântua.\n\n<b>Escreveu</b> a Eneida.",
  cover: null,
  location: null,
  start_year: -69,
  end_year: -18,
  aliases: [],
  sections: [],
  relations: [],
  sources: [],
};

const section = (key: string, position: number): Section => ({
  section_key: key,
  title: key.toUpperCase(),
  position,
  content: [{ type: "paragraph", text: [{ text: key, bold: false, italic: false, href: null }] }],
});

const relation: Relation = {
  direction: "outgoing",
  relation_type: "author_of",
  label: "é autor de",
  description: null,
  start_year: -28,
  end_year: -18,
  entity: { slug: "eneida", name: "Eneida", entity_type: "work", summary: null },
};

const source = (overrides: Partial<Source>): Source => ({
  id: "s1",
  title: "Vida de Virgílio",
  source_type: "book",
  author_or_institution: "Suetônio",
  publication_year: null,
  publisher_or_journal: null,
  identifier: null,
  url: null,
  contribution_type: "reference",
  locator: "§ 3",
  ...overrides,
});

describe("EntityHeader", () => {
  it("shows type and dates, name, original name, summary and the reading call", () => {
    const html = renderToStaticMarkup(
      <EntityHeader
        entity={{
          ...entity,
          aliases: [
            { alias: "Virgil", language_code: "en", alias_type: null, start_year: null, end_year: null },
            { alias: "Publius Vergilius Maro", language_code: "la", alias_type: null, start_year: null, end_year: null },
          ],
        }}
      />,
    );

    expect(html).toContain(">Pessoa<");
    expect(html).toContain(">70–19 a.C.</span>");
    expect(html).toMatch(/<h1[^>]*>Virgílio<\/h1>/);
    expect(html).toMatch(/<p lang="la"[^>]*>Publius Vergilius Maro<\/p>/);
    expect(html).toContain("Poeta romano.");
    expect(html).toContain('href="#leitura"');
    expect(html.replace(/<!-- -->/g, "")).toContain("Começar a leitura · 1 min");
  });

  it("stays a single column without dates, original name or cover, and leaves the description to the text", () => {
    const html = renderToStaticMarkup(<EntityHeader entity={{ ...entity, start_year: null, end_year: null }} />);

    expect(html).not.toContain('aria-hidden="true"> · </span>');
    expect(html).not.toContain("<figure");
    expect(html).not.toContain("lang=");
    expect(html).not.toContain("Escreveu");
    expect(html).not.toContain("Ver no globo");
  });
});

describe("EntityIntroduction", () => {
  it("renders the description as escaped paragraphs", () => {
    const html = renderToStaticMarkup(<EntityIntroduction description={entity.description} />);

    expect(html.match(/<p>/g)).toHaveLength(2);
    expect(html).toContain("&lt;b&gt;Escreveu");
  });

  it("renders nothing without a description", () => {
    expect(renderToStaticMarkup(<EntityIntroduction description={null} />)).toBe("");
  });
});

describe("EntitySections", () => {
  it("orders sections by position and anchors each one by its key", () => {
    const html = renderToStaticMarkup(<EntitySections sections={[section("obras", 2), section("origem", 1)]} />);

    expect(html.indexOf('id="origem"')).toBeLessThan(html.indexOf('id="obras"'));
    expect(html).toMatch(/<h2 id="origem-title"[^>]*>ORIGEM<\/h2>/);
  });
});

describe("EntityRelations", () => {
  it("turns each relation into a card with label, type, period, name and summary", () => {
    const html = renderToStaticMarkup(
      <EntityRelations
        relations={[
          { ...relation, description: "Deixada inacabada.", entity: { ...relation.entity, summary: "Poema épico." } },
        ]}
      />,
    );

    expect(html).toContain('id="conexoes"');
    expect(html).toContain("Continue a viagem");
    expect(html).toContain('href="/entidade/eneida"');
    expect(html.replace(/<!-- -->/g, "")).toContain("é autor de · Obra<span");
    expect(html).toContain("> · 29–19 a.C.</span>");
    expect(html).toContain("Deixada inacabada.");
    expect(html).toContain("Poema épico.");
  });

  it("renders nothing when there are no relations", () => {
    expect(renderToStaticMarkup(<EntityRelations relations={[]} />)).toBe("");
  });
});

describe("EntitySources", () => {
  it("links the title only for http(s) urls", () => {
    const safe = renderToStaticMarkup(<EntitySources sources={[source({ url: "https://example.org/vita" })]} />);
    const unsafe = renderToStaticMarkup(<EntitySources sources={[source({ url: "javascript:alert(1)" })]} />);

    expect(safe).toContain('<a href="https://example.org/vita" target="_blank" rel="noopener noreferrer"');
    expect(unsafe).not.toContain("<a");
    expect(unsafe).toContain("<cite>Vida de Virgílio</cite>");
  });

  it("shows author, title and locator", () => {
    const html = renderToStaticMarkup(<EntitySources sources={[source({})]} />);

    expect(html).toContain("Suetônio. <cite>Vida de Virgílio</cite>. § 3");
  });
});

describe("opening without cover", () => {
  it("puts the region map where the cover would be", () => {
    const html = renderToStaticMarkup(
      <EntityHeader entity={{ ...entity, location: { type: "Point", coordinates: [10.79, 45.16] } }} />,
    );

    expect(html).toContain('role="img" aria-label="Mapa da região de Virgílio"');
    expect(html).toContain("45,16° N · 10,79° L");
    expect(html).toContain('href="/?entidade=virgilio"');
  });
});

describe("EntityFacts", () => {
  const alias = (name: string, language_code: string) => ({
    alias: name,
    language_code,
    alias_type: null,
    start_year: null,
    end_year: null,
  });
  const related = (slug: string): Relation => ({ ...relation, entity: { ...relation.entity, slug, name: slug } });

  it("shows place, other names, the first connections and a summary of the sources", () => {
    const html = renderToStaticMarkup(
      <EntityFacts
        entity={{
          ...entity,
          location: { type: "Point", coordinates: [10.79, 45.16] },
          aliases: [alias("Publius Vergilius Maro", "la"), alias("Virgil", "en"), alias("Vergil", "de")],
          relations: ["eneida", "georgicas", "bucolicas", "mantua"].map(related),
          sources: [source({})],
        }}
        showMap
      />,
    );

    expect(html).toContain('role="img"');
    expect(html).toContain(">Virgil · Vergil</p>");
    expect(html).not.toContain("Publius Vergilius Maro");
    expect(html).toContain("Conexões · 4");
    expect(html.match(/href="\/entidade\//g)).toHaveLength(3);
    expect(html).toContain('href="#conexoes"');
    expect(html).toContain("Ver todas ↓");
    expect(html).toContain("<cite>Vida de Virgílio</cite>");
  });

  it("leaves out empty blocks and the map already shown in the opening", () => {
    const withoutMap = renderToStaticMarkup(
      <EntityFacts entity={{ ...entity, location: { type: "Point", coordinates: [10.79, 45.16] } }} showMap={false} />,
    );
    const bare = renderToStaticMarkup(<EntityFacts entity={entity} showMap />);

    expect(withoutMap).not.toContain('role="img"');
    expect(withoutMap).toContain("Onde");
    expect(bare).toBe('<div class="flex flex-col gap-5"></div>');
  });
});

describe("EntityBody", () => {
  const navCount = (html: string) => html.match(/aria-label="Seções"/g)?.length ?? 0;

  it("offers the numbered section menu, in both layouts, from two sections on", () => {
    const html = renderToStaticMarkup(<EntityBody entity={{ ...entity, sections: [section("b", 2), section("a", 1)] }} />);

    expect(navCount(html)).toBe(2);
    expect(html.indexOf('href="#a"')).toBeLessThan(html.indexOf('href="#b"'));
    expect(html).toContain('id="leitura"');
  });

  it("has no section menu with a single section", () => {
    expect(navCount(renderToStaticMarkup(<EntityBody entity={{ ...entity, sections: [section("a", 1)] }} />))).toBe(0);
  });
});
