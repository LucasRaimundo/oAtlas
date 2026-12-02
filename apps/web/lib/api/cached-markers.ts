import { cacheLife } from "next/cache";

import { getMarkers } from "./markers";

/**
 * Marcadores com cache de 60 s, como as páginas: o que for publicado no painel aparece no globo em até um minuto.
 * Falhas lançam erro e não preenchem o cache; quem chama decide mostrar o globo sem marcadores.
 */
export async function getMarkersCached() {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return getMarkers();
}
