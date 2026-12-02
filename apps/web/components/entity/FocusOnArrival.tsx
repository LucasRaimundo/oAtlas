"use client";

import { useEffect } from "react";

/**
 * Ao chegar pela navegação do app (por exemplo, "Ler a história" na prévia do globo), o elemento que tinha o foco
 * some com a página anterior e o foco cai no `body`: o Tab seguinte fica sem ponto de partida e o leitor de tela,
 * sem referência. Nesse caso o foco vai para o topo, como num carregamento direto.
 */
export function FocusOnArrival({ targetId }: { targetId: string }) {
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    document.getElementById(targetId)?.focus({ preventScroll: true });
  }, [targetId]);
  return null;
}
