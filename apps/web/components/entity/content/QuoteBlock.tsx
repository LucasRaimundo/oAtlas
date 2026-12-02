import type { ContentBlock } from "@/lib/api/entities";

import { TextRuns } from "./TextRuns";

type Quote = Extract<ContentBlock, { type: "quote" }>;

export function QuoteBlock({ block }: { block: Quote }) {
  return (
    // Citação em destaque: pausa visual no texto, grande e centralizada.
    <figure className="my-16 text-center sm:my-20">
      <blockquote className="font-serif text-3xl leading-tight font-medium text-balance italic sm:text-[2.5rem]">
        <TextRuns runs={block.text} />
      </blockquote>
      {block.caption && (
        <figcaption className="mt-5 text-xs tracking-[0.2em] text-gold uppercase sm:text-sm">{block.caption}</figcaption>
      )}
    </figure>
  );
}
