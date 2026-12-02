/** Esqueleto da abertura enquanto os dados chegam: mesma largura e proporções, sem saltos quando o conteúdo entra. */
export function EntitySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando a entidade"
      className="mx-auto flex max-w-[1320px] animate-pulse flex-col gap-10 px-4 pt-12 pb-14 sm:px-8 lg:flex-row lg:items-center lg:gap-14 lg:pt-16"
    >
      <div className="flex-1">
        <div className="h-3 w-32 rounded bg-cold-white/10" />
        <div className="mt-5 h-16 w-3/4 rounded bg-cold-white/10 lg:h-20" />
        <div className="mt-8 h-4 w-full max-w-[36rem] rounded bg-cold-white/10" />
        <div className="mt-2 h-4 w-5/6 max-w-[30rem] rounded bg-cold-white/10" />
        <div className="mt-8 h-11 w-52 rounded bg-cold-white/10" />
      </div>
      <div className="hidden h-[26rem] flex-1 rounded bg-cold-white/5 lg:block" />
    </div>
  );
}
