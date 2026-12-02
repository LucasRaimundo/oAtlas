import { BackToGlobe } from "@/components/entity/BackToGlobe";
import { PAGE_TOP_ID } from "@/components/entity/anchors";
import { ReadingProgress } from "@/components/entity/ReadingProgress";

// Moldura comum à página, ao não encontrada e ao erro: a casca estática que chega antes dos dados.
// Cada uma escolhe a própria largura: a entidade usa a tela toda, os avisos ficam numa coluna de leitura.
export default function EntityLayout({ children }: LayoutProps<"/entidade/[slug]">) {
  return (
    <div className="min-h-full bg-deep-blue">
      <div
        id={PAGE_TOP_ID}
        tabIndex={-1}
        className="sticky top-0 z-20 border-b border-cold-white/10 bg-space-black/95 outline-none backdrop-blur"
      >
        <div className="mx-auto grid min-h-16 max-w-[1320px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-8">
          <BackToGlobe />
          <span className="font-serif text-xl tracking-[0.3em]">ATLAS</span>
        </div>
        <ReadingProgress />
      </div>
      <main>{children}</main>
    </div>
  );
}
