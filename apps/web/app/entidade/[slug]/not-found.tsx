export default function EntityNotFound() {
  return (
    <section className="mx-auto max-w-[68ch] px-4 py-16 sm:px-6">
      <h1 className="font-serif text-4xl font-semibold">Entidade não encontrada</h1>
      <p className="mt-4 leading-relaxed text-cold-white/80">
        Não há nenhuma entidade publicada neste endereço. Ela pode ter mudado de nome ou ainda estar em revisão.
      </p>
    </section>
  );
}
