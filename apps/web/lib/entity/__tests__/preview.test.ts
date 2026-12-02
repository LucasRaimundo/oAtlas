import { describe, expect, it } from "vitest";

import type { Entity } from "@/lib/api/entities";

import { toPreview } from "../preview";

const run = (text: string) => ({ text, bold: false, italic: false, href: null });

const virgilio: Entity = {
  id: "1",
  slug: "virgilio",
  name: "Virgílio",
  entity_type: "person",
  summary: "Poeta romano.",
  description: "Nasceu perto de Mântua.",
  cover: {
    id: "c1",
    alt_text: "Mosaico de Virgílio",
    caption: "Virgílio entre Clio e Melpômene",
    author: "Giorces",
    license: { code: "cc_by", label: "CC BY 2.5", url: "https://creativecommons.org/licenses/by/2.5/" },
    source_url: "https://commons.wikimedia.org/wiki/File:Virgil.jpg",
    width: 1000,
    height: 970,
    renditions: [
      { width: 960, path: "/v1/media/c1/960.webp?v=1" },
      { width: 480, path: "/v1/media/c1/480.webp?v=1" },
    ],
  },
  location: { type: "Point", coordinates: [10.79, 45.16] },
  start_year: -69,
  end_year: -18,
  aliases: [],
  sections: [
    { section_key: "a", title: "A", position: 1, content: [{ type: "paragraph", text: [run("palavra ".repeat(390))] }] },
    { section_key: "b", title: "B", position: 2, content: [] },
  ],
  relations: [
    {
      direction: "outgoing",
      relation_type: "author_of",
      label: "é autor de",
      description: null,
      start_year: null,
      end_year: null,
      entity: { slug: "eneida", name: "Eneida", entity_type: "work", summary: null },
    },
    {
      direction: "outgoing",
      relation_type: "nasceu-em",
      label: null,
      description: null,
      start_year: null,
      end_year: null,
      entity: { slug: "mantua", name: "Mântua", entity_type: "place", summary: null },
    },
  ],
  sources: [
    {
      id: "s1",
      title: "Vida de Virgílio",
      source_type: "book",
      author_or_institution: "Suetônio",
      publication_year: null,
      publisher_or_journal: null,
      identifier: null,
      url: null,
      contribution_type: "fundamenta",
      locator: null,
    },
  ],
};

describe("toPreview", () => {
  it("keeps what the card shows: counts, first connection and the cover with its credit", () => {
    expect(toPreview(virgilio)).toEqual({
      slug: "virgilio",
      name: "Virgílio",
      entity_type: "person",
      start_year: -69,
      end_year: -18,
      summary: "Poeta romano.",
      cover: {
        src: "/midia/c1/960.webp?v=1",
        srcSet: "/midia/c1/480.webp?v=1 480w, /midia/c1/960.webp?v=1 960w",
        alt: "Mosaico de Virgílio",
        credit: "Giorces · CC BY 2.5",
      },
      first_connection: { label: "é autor de", name: "Eneida" },
      sections: 2,
      reading_minutes: 2,
      sources: 1,
    });
  });

  it("works without cover, relations or label", () => {
    const bare = toPreview({ ...virgilio, cover: null, relations: virgilio.relations.slice(1), sources: [] });

    expect(bare.cover).toBeNull();
    expect(bare.first_connection).toEqual({ label: "nasceu-em", name: "Mântua" });
    expect(toPreview({ ...virgilio, relations: [] }).first_connection).toBeNull();
  });

  it("drops a cover whose sizes are outside the expected format", () => {
    const cover = { ...virgilio.cover!, renditions: [{ width: 480, path: "https://elsewhere/x.webp" }] };

    expect(toPreview({ ...virgilio, cover }).cover).toBeNull();
  });
});
