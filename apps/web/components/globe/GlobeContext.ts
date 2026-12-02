"use client";

import { createContext, useContext } from "react";

import type { GlobeHandle } from "@/domain/geography/globe";

/** O globo já criado, para as camadas desenhadas por cima dele; `null` enquanto carrega ou se falhou. */
export const GlobeContext = createContext<GlobeHandle | null>(null);

export function useGlobe(): GlobeHandle | null {
  return useContext(GlobeContext);
}
