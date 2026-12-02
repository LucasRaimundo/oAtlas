/**
 * Regras dos marcadores no globo, sem Cesium: quem aparece, onde fica a etiqueta e como se agrupam.
 * Plano da exploração no globo, §1.3.
 */

export type MarkerTier = "principal" | "secundario" | "especial";

export type GlobeMarker = {
  slug: string;
  name: string;
  entityType: string;
  tier: MarkerTier;
  longitude: number;
  latitude: number;
};

export type Vec3 = { x: number; y: number; z: number };

// Secundários só aparecem ao aproximar da região; a etiqueta deles, mais perto ainda, para não amontoar.
export const SECONDARY_MAX_HEIGHT_M = 4_000_000;
export const SECONDARY_LABEL_MAX_HEIGHT_M = 1_500_000;
export const GROUP_RADIUS_PX = 48;
// Abaixo disso os membros estão na mesma cidade: aproximar não os separa de forma útil, então o grupo vira lista.
export const SAME_CITY_KM = 10;

// Ao selecionar, a câmera desce até aqui (ou fica onde está, se já estiver mais perto): o bastante para ver a
// região em volta e os secundários, sem perder o contexto.
export const SELECTION_HEIGHT_M = 1_500_000;

export function selectionHeight(cameraHeight: number): number {
  return Math.min(cameraHeight, SELECTION_HEIGHT_M);
}

const TIER_PRIORITY: Record<MarkerTier, number> = { principal: 0, especial: 1, secundario: 2 };

export function byPriority(a: GlobeMarker, b: GlobeMarker): number {
  return TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier] || a.name.localeCompare(b.name, "pt-BR");
}

export function isTierVisible(tier: MarkerTier, cameraHeight: number): boolean {
  return tier !== "secundario" || cameraHeight <= SECONDARY_MAX_HEIGHT_M;
}

export function showsLabel(tier: MarkerTier, cameraHeight: number): boolean {
  return tier !== "secundario" || cameraHeight <= SECONDARY_LABEL_MAX_HEIGHT_M;
}

// WGS 84, o mesmo elipsoide do Cesium.
const WGS84_A = 6_378_137;
const WGS84_E2 = 6.694_379_990_14e-3;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Ponto na superfície em coordenadas cartesianas centradas na Terra (m), como as da câmera do Cesium. */
export function surfacePoint(longitude: number, latitude: number): Vec3 {
  const lon = toRadians(longitude);
  const lat = toRadians(latitude);
  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * Math.sin(lat) ** 2);
  return {
    x: n * Math.cos(lat) * Math.cos(lon),
    y: n * Math.cos(lat) * Math.sin(lon),
    z: n * (1 - WGS84_E2) * Math.sin(lat),
  };
}

/**
 * O ponto está do lado da Terra voltado para a câmera: o vetor do ponto até a câmera forma ângulo agudo com a
 * normal da superfície. O Cesium não exporta o oclusor elipsoidal, por isso esta conta.
 */
export function isFacingCamera(longitude: number, latitude: number, camera: Vec3): boolean {
  const point = surfacePoint(longitude, latitude);
  const lon = toRadians(longitude);
  const lat = toRadians(latitude);
  const normal = { x: Math.cos(lat) * Math.cos(lon), y: Math.cos(lat) * Math.sin(lon), z: Math.sin(lat) };
  return (
    normal.x * (camera.x - point.x) + normal.y * (camera.y - point.y) + normal.z * (camera.z - point.z) > 0
  );
}

export type PlacedMarker = { marker: GlobeMarker; x: number; y: number };
export type MarkerGroup = { x: number; y: number; members: GlobeMarker[] };

/**
 * Agrupamento guloso em espaço de tela: na ordem de prioridade, cada marcador entra no primeiro grupo cujo
 * âncora esteja a menos de `radius` px; senão, abre um grupo. A âncora é o marcador de maior prioridade.
 */
export function groupMarkers(placed: PlacedMarker[], radius = GROUP_RADIUS_PX): MarkerGroup[] {
  const groups: MarkerGroup[] = [];
  const ordered = placed.toSorted((a, b) => byPriority(a.marker, b.marker));
  for (const item of ordered) {
    const group = groups.find((g) => (g.x - item.x) ** 2 + (g.y - item.y) ** 2 < radius ** 2);
    if (group) group.members.push(item.marker);
    else groups.push({ x: item.x, y: item.y, members: [item.marker] });
  }
  return groups;
}

const EARTH_RADIUS_KM = 6371;

export function distanceKm(a: GlobeMarker, b: GlobeMarker): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isSameCity(members: GlobeMarker[]): boolean {
  return members.every((a, i) => members.slice(i + 1).every((b) => distanceKm(a, b) < SAME_CITY_KM));
}

/** Retângulo que contém os membros (graus), para a câmera aproximar até separá-los. */
export function boundsOf(members: GlobeMarker[]) {
  const longitudes = members.map((m) => m.longitude);
  const latitudes = members.map((m) => m.latitude);
  return {
    west: Math.min(...longitudes),
    south: Math.min(...latitudes),
    east: Math.max(...longitudes),
    north: Math.max(...latitudes),
  };
}
