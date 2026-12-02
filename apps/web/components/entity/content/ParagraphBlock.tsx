import type { ContentBlock } from "@/lib/api/entities";

import { TextRuns } from "./TextRuns";

type Paragraph = Extract<ContentBlock, { type: "paragraph" }>;

export function ParagraphBlock({ block }: { block: Paragraph }) {
  return (
    <p className="my-5 text-lg leading-[1.75]">
      <TextRuns runs={block.text} />
    </p>
  );
}
