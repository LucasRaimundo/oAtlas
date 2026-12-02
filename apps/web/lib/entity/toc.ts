/**
 * Seção em leitura: a última cujo topo já passou da linha de leitura (logo abaixo da barra fixa). Antes da
 * primeira, nenhuma; no fim da página, a última, mesmo curta demais para chegar à linha.
 */
export function activeSectionIndex(tops: number[], { line, atBottom }: { line: number; atBottom: boolean }): number {
  if (tops.length === 0) return -1;
  if (atBottom) return tops.length - 1;
  let active = -1;
  tops.forEach((top, index) => {
    if (top <= line) active = index;
  });
  return active;
}
