import { splitParagraphs } from "@/lib/entity/format";

/** A descrição abre o texto, antes da primeira seção. É texto puro: linhas em branco separam parágrafos. */
export function EntityIntroduction({ description }: { description: string | null }) {
  const paragraphs = splitParagraphs(description);
  if (paragraphs.length === 0) return null;
  return (
    <div className="space-y-5 text-lg leading-[1.75]">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}
