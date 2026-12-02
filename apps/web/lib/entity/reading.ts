import type { ContentBlock, Entity, ListItem, TextRun } from "@/lib/api/entities";

const WORDS_PER_MINUTE = 200;
// Idiomas do nome original numa enciclopédia da Antiguidade. O revisor escolhe qual aparece pelo idioma no painel.
const ORIGINAL_NAME_LANGUAGES = ["la", "grc"];

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function runsWords(runs: TextRun[]): number {
  return runs.reduce((total, run) => total + countWords(run.text), 0);
}

function itemsWords(items: ListItem[]): number {
  return items.reduce((total, item) => total + runsWords(item.text) + itemsWords(item.items), 0);
}

function blockWords(block: ContentBlock): number {
  switch (block.type) {
    case "list":
      return itemsWords(block.items);
    case "quote":
      return runsWords(block.text) + countWords(block.caption ?? "");
    default:
      return runsWords(block.text);
  }
}

/** Minutos de leitura da introdução e das seções; ao menos 1. */
export function readingMinutes(entity: Pick<Entity, "description" | "sections">): number {
  const words =
    countWords(entity.description ?? "") +
    entity.sections.reduce((total, section) => total + section.content.reduce((sum, b) => sum + blockWords(b), 0), 0);
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export type Alias = Entity["aliases"][number];

/** Primeiro nome em latim ou grego antigo: o nome original que aparece sob o título. */
export function primaryAlias(aliases: Alias[]): Alias | null {
  return aliases.find((alias) => ORIGINAL_NAME_LANGUAGES.includes(alias.language_code ?? "")) ?? null;
}

const coordinate = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "45,16° N · 10,79° L": latitude primeiro, como se lê em português; L e O para leste e oeste. */
export function formatCoordinates([longitude, latitude]: [number, number]): string {
  const lat = `${coordinate.format(Math.abs(latitude))}° ${latitude >= 0 ? "N" : "S"}`;
  const lon = `${coordinate.format(Math.abs(longitude))}° ${longitude >= 0 ? "L" : "O"}`;
  return `${lat} · ${lon}`;
}
