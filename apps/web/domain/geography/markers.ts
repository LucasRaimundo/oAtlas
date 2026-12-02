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
  return facingTest(longitude, latitude)(camera);
}

/** O mesmo teste preparado para um ponto fixo: ponto e normal calculados uma vez, um produto escalar por chamada. */
export function facingTest(longitude: number, latitude: number): (camera: Vec3) => boolean {
  const point = surfacePoint(longitude, latitude);
  const lon = toRadians(longitude);
  const lat = toRadians(latitude);
  const nx = Math.cos(lat) * Math.cos(lon);
  const ny = Math.cos(lat) * Math.sin(lon);
  const nz = Math.sin(lat);
  return (camera) => nx * (camera.x - point.x) + ny * (camera.y - point.y) + nz * (camera.z - point.z) > 0;
}

export type PlacedMarker = { marker: GlobeMarker; x: number; y: number };

// Faixa em volta do marcador selecionado onde as etiquetas colidem: a dele vai até ~240 px à direita, e a de um
// vizinho à esquerda (até ~240 px) passa por cima do ponto selecionado. Um vizinho nessa faixa perde a etiqueta.
const SELECTED_LABEL_BOX = { left: -240, right: 240, halfHeight: 32 };

/** A etiqueta de `other` colidiria com o marcador selecionado ou com a etiqueta dele. */
export function isUnderSelectedLabel(selected: { x: number; y: number }, other: { x: number; y: number }): boolean {
  const dx = other.x - selected.x;
  return (
    dx >= SELECTED_LABEL_BOX.left && dx <= SELECTED_LABEL_BOX.right && Math.abs(other.y - selected.y) <= SELECTED_LABEL_BOX.halfHeight
  );
}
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

/**
 * Onde a câmera deve mirar para o ponto escolhido ficar no centro da área livre da tela, e não sob a prévia.
 * `coveredRight` e `coveredBottom` são os px cobertos pelo painel (desktop) ou pela folha (celular). O Cesium aplica
 * o campo de visão (`fieldOfView`, radianos) à maior dimensão da tela.
 */
export function aimBeside(
  target: { longitude: number; latitude: number },
  view: { height: number; width: number; screenHeight: number; fieldOfView: number },
  covered: { right: number; bottom: number },
): { longitude: number; latitude: number } {
  const metersPerPixel = (2 * view.height * Math.tan(view.fieldOfView / 2)) / Math.max(view.width, view.screenHeight);
  const metersPerDegreeLatitude = 111_320;
  const metersPerDegreeLongitude = metersPerDegreeLatitude * Math.max(Math.cos(toRadians(target.latitude)), 0.01);
  // Painel à direita: a câmera mira à direita do ponto (leste). Folha embaixo: mira abaixo do ponto (sul).
  return {
    longitude: target.longitude + ((covered.right / 2) * metersPerPixel) / metersPerDegreeLongitude,
    latitude: target.latitude - ((covered.bottom / 2) * metersPerPixel) / metersPerDegreeLatitude,
  };
}
