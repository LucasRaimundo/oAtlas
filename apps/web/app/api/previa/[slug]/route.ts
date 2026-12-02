import type { NextRequest } from "next/server";

import { getEntityCached } from "@/lib/api/cached-entities";
import { toPreview } from "@/lib/entity/preview";

/**
 * Prévia de uma entidade para o cartão do globo. Usa o mesmo cache do detalhe: abrir a prévia e depois a página
 * faz uma chamada só ao ortelius, e a API continua escondida do navegador.
 */
export async function GET(_request: NextRequest, context: RouteContext<"/api/previa/[slug]">) {
  const { slug } = await context.params;
  try {
    const lookup = await getEntityCached(slug);
    if (!lookup.found) return Response.json({ detail: "entidade não encontrada" }, { status: 404 });
    return Response.json(toPreview(lookup.entity));
  } catch (error) {
    // Detalhes só no log do servidor; o navegador recebe um corpo neutro e oferece nova tentativa.
    console.error("[previa] ortelius indisponível", { slug, error });
    return Response.json({ detail: "prévia indisponível" }, { status: 503 });
  }
}
