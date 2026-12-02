import { connection } from "next/server";

import { getMarkersCached } from "@/lib/api/cached-markers";
import type { MapMarker } from "@/lib/api/markers";
import type { GlobeMarker } from "@/domain/geography/markers";

import { MarkerLayer } from "./MarkerLayer";

function toGlobeMarker(marker: MapMarker): GlobeMarker {
  const [longitude, latitude] = marker.coordinates;
  return {
    slug: marker.slug,
    name: marker.name,
    entityType: marker.entity_type,
    tier: marker.marker_tier,
    longitude,
    latitude,
  };
}

/**
 * Busca os marcadores na hora do acesso (`connection()`): sem isso, o build buscaria a lista uma vez e
 * dependeria do ortelius no ar. Fica dentro de um Suspense, então o globo nunca espera por ela.
 */
export async function GlobeMarkers() {
  await connection();
  let markers: MapMarker[];
  try {
    markers = await getMarkersCached();
  } catch (error) {
    console.error("[globe] marcadores indisponíveis", error);
    return (
      <p
        role="status"
        className="absolute top-4 right-4 rounded border border-gold/30 bg-deep-blue/70 px-3 py-1.5 text-xs text-cold-white/80 backdrop-blur"
      >
        Não foi possível carregar os pontos do Atlas.
      </p>
    );
  }
  return <MarkerLayer markers={markers.map(toGlobeMarker)} />;
}
