import { z } from "zod";

/** Tipo do nome de lugar: define estilo e a partir de que distância aparece. */
export type PlaceKind = "continent" | "country" | "city";

export type PlaceLabel = {
  kind: PlaceKind;
  name: string;
  longitude: number;
  latitude: number;
  /** Altura de câmera (m) acima da qual o nome some. */
  maxHeight: number;
  /** Altura de câmera (m) abaixo da qual o nome some: continentes não fazem sentido de perto. */
  minHeight: number;
};

const zItem = z.tuple([z.string().min(1), z.number(), z.number(), z.number().min(0)]);
const zLabelsFile = z.object({
  source: z.string(),
  continents: z.array(zItem),
  countries: z.array(zItem),
  cities: z.array(zItem),
});

// Calibração: um nome com zoom mínimo z (escala de mapa web) aparece com a câmera abaixo de
// HEIGHT_AT_ZOOM_ZERO / 2^z. Com 48.000 km, z 2 (grandes países) aparece a 12.000 km, quase o globo inteiro;
// Roma (z 2,7) a ~7.400 km; Veneza (z 5,1) a ~1.400 km.
const HEIGHT_AT_ZOOM_ZERO_M = 48_000_000;
const CONTINENT_MIN_HEIGHT_M = 3_500_000;

export function heightForZoom(zoom: number): number {
  return HEIGHT_AT_ZOOM_ZERO_M / 2 ** zoom;
}

/** Lê `public/geo/labels.json`; formato inválido lança erro, e o globo segue sem nomes. */
export function parsePlaceLabels(data: unknown): PlaceLabel[] {
  const file = zLabelsFile.parse(data);
  const toLabels = (kind: PlaceKind, items: z.infer<typeof zItem>[]): PlaceLabel[] =>
    items.map(([name, longitude, latitude, zoom]) => ({
      kind,
      name,
      longitude,
      latitude,
      maxHeight: kind === "continent" ? Number.POSITIVE_INFINITY : heightForZoom(zoom),
      minHeight: kind === "continent" ? CONTINENT_MIN_HEIGHT_M : 0,
    }));
  return [
    ...toLabels("continent", file.continents),
    ...toLabels("country", file.countries),
    ...toLabels("city", file.cities),
  ];
}

// A grade só orienta de longe; perto, as linhas a cada 30° ficam fora da tela e a textura perderia nitidez.
const GRID_FULL_HEIGHT_M = 8_000_000;
const GRID_HIDDEN_HEIGHT_M = 2_500_000;
export const GRID_MAX_OPACITY = 0.14;

export function gridOpacity(cameraHeight: number): number {
  if (cameraHeight >= GRID_FULL_HEIGHT_M) return GRID_MAX_OPACITY;
  if (cameraHeight <= GRID_HIDDEN_HEIGHT_M) return 0;
  return (GRID_MAX_OPACITY * (cameraHeight - GRID_HIDDEN_HEIGHT_M)) / (GRID_FULL_HEIGHT_M - GRID_HIDDEN_HEIGHT_M);
}
