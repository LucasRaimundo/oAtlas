import { describe, expect, it } from "vitest";

import type { Section } from "@/lib/api/entities";

import { formatCoordinates, primaryAlias, readingMinutes, type Alias } from "../reading";

const words = (count: number) => Array.from({ length: count }, () => "palavra").join(" ");
const run = (text: string) => ({ text, bold: false, italic: false, href: null });

function section(content: Section["content"]): Section {
  return { section_key: "s", title: "S", position: 1, content };
}

describe("readingMinutes", () => {
  it("counts the description and every kind of block at 200 words per minute", () => {
    const sections = [
      section([
        { type: "heading", level: 3, text: [run(words(100))] },
        { type: "paragraph", text: [run(words(300)), run(` ${words(100)}`)] },
        { type: "list", style: "unordered", items: [{ text: [run(words(150))], items: [{ text: [run(words(50))], items: [] }] }] },
        { type: "quote", text: [run(words(80))], caption: words(20) },
      ]),
    ];

    expect(readingMinutes({ description: words(200), sections })).toBe(5);
  });

  it("never says zero minutes", () => {
    expect(readingMinutes({ description: null, sections: [] })).toBe(1);
  });
});

describe("primaryAlias", () => {
  const alias = (name: string, language_code: string | null): Alias => ({
    alias: name,
    language_code,
    alias_type: null,
    start_year: null,
    end_year: null,
  });

  it("picks the first Latin or Ancient Greek name", () => {
    const aliases = [alias("Augusto", "pt"), alias("Σεβαστός", "grc"), alias("Augustus", "la")];

    expect(primaryAlias(aliases)?.alias).toBe("Σεβαστός");
  });

  it("returns null when there is no original name", () => {
    expect(primaryAlias([alias("Virgil", "en"), alias("Sem idioma", null)])).toBeNull();
  });
});

describe("formatCoordinates", () => {
  it.each([
    [[10.7914, 45.1564], "45,16° N · 10,79° L"],
    [[-4.5, -33.25], "33,25° S · 4,50° O"],
  ] as const)("formats %j as %j", ([longitude, latitude], expected) => {
    expect(formatCoordinates([longitude, latitude])).toBe(expected);
  });
});
