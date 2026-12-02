import {
  Cartesian2,
  Cartesian3,
  Color,
  Credit,
  DistanceDisplayCondition,
  HorizontalOrigin,
  LabelCollection,
  LabelStyle,
  NearFarScalar,
  PointPrimitiveCollection,
  SingleTileImageryProvider,
  VerticalOrigin,
  type CesiumWidget,
  type ImageryLayer,
} from "cesium";

import { gridOpacity, parsePlaceLabels, type PlaceKind, type PlaceLabel } from "@/domain/geography/placeLabels";

const LABELS_URL = "/geo/labels.json";
const COLD_WHITE = Color.fromCssColorString("#dce5ef");
const SPACE_BLACK = Color.fromCssColorString("#05070b");
const GRID_STEP_DEGREES = 30;
const FADE_START = 0.8;

type KindStyle = { size: number; weight: number; alpha: number; uppercase: boolean };

const STYLES: Record<PlaceKind, KindStyle> = {
  continent: { size: 13, weight: 500, alpha: 0.7, uppercase: true },
  country: { size: 13, weight: 500, alpha: 0.8, uppercase: false },
  city: { size: 12, weight: 400, alpha: 0.75, uppercase: false },
};

/**
 * Grade de 30° como textura única sobre a imagem de satélite. O `GridImageryProvider` do Cesium desenha um número
 * fixo de linhas por tile, e a grade adensaria ao aproximar; aqui o espaçamento é fixo e a grade some de perto.
 */
async function addGraticule(widget: CesiumWidget): Promise<() => void> {
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 2048;
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  context.strokeStyle = "#ffffff";
  context.lineWidth = 2;
  const pixelsPerDegree = canvas.width / 360;
  context.beginPath();
  for (let longitude = -180; longitude < 180; longitude += GRID_STEP_DEGREES) {
    const x = (longitude + 180) * pixelsPerDegree;
    context.moveTo(x, 0);
    context.lineTo(x, canvas.height);
  }
  for (let latitude = -60; latitude <= 60; latitude += GRID_STEP_DEGREES) {
    const y = (90 - latitude) * pixelsPerDegree;
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
  }
  context.stroke();

  const provider = await SingleTileImageryProvider.fromUrl(canvas.toDataURL("image/png"));
  if (widget.isDestroyed()) return () => {};
  const layer: ImageryLayer = widget.imageryLayers.addImageryProvider(provider);
  const { scene } = widget;
  // A cada quadro, mas só escreve quando a opacidade muda de fato (camera.changed só dispara após 50% de
  // mudança na câmera e faria a grade esmaecer aos saltos).
  const update = () => {
    const alpha = gridOpacity(scene.camera.positionCartographic.height);
    if (Math.abs(alpha - layer.alpha) > 0.002) layer.alpha = alpha;
  };
  layer.alpha = gridOpacity(scene.camera.positionCartographic.height);
  const removeListener = scene.postRender.addEventListener(update);
  return () => {
    removeListener();
    if (!widget.isDestroyed()) widget.imageryLayers.remove(layer, true);
  };
}

/** Nome real da Geist carregada pelo Next (o nome da família é gerado no build). */
function pageFontFamily(): string {
  return getComputedStyle(document.body).fontFamily || "sans-serif";
}

function addPlaceLabels(widget: CesiumWidget, places: PlaceLabel[]): () => void {
  const family = pageFontFamily();
  const labels = new LabelCollection();
  const points = new PointPrimitiveCollection();

  for (const place of places) {
    const style = STYLES[place.kind];
    const position = Cartesian3.fromDegrees(place.longitude, place.latitude);
    const far = place.maxHeight;
    const visibility = new DistanceDisplayCondition(place.minHeight, far);
    // Esmaece no último quinto antes de sumir, em vez de desaparecer de uma vez.
    const fade = Number.isFinite(far) ? new NearFarScalar(far * FADE_START, 1, far, 0) : undefined;
    const isCity = place.kind === "city";

    labels.add({
      position,
      text: style.uppercase ? place.name.toUpperCase().split("").join(" ") : place.name,
      font: `${style.weight} ${style.size}px ${family}`,
      fillColor: COLD_WHITE.withAlpha(style.alpha),
      outlineColor: SPACE_BLACK.withAlpha(0.7),
      outlineWidth: 3,
      style: LabelStyle.FILL_AND_OUTLINE,
      horizontalOrigin: isCity ? HorizontalOrigin.LEFT : HorizontalOrigin.CENTER,
      verticalOrigin: VerticalOrigin.CENTER,
      pixelOffset: isCity ? new Cartesian2(6, 0) : Cartesian2.ZERO,
      distanceDisplayCondition: visibility,
      translucencyByDistance: fade,
    });
    if (isCity) {
      points.add({
        position,
        pixelSize: 3,
        color: COLD_WHITE.withAlpha(0.7),
        outlineColor: SPACE_BLACK.withAlpha(0.6),
        outlineWidth: 1,
        distanceDisplayCondition: visibility,
        translucencyByDistance: fade,
      });
    }
  }

  const { primitives } = widget.scene;
  primitives.add(points);
  primitives.add(labels);
  return () => {
    if (widget.isDestroyed()) return;
    primitives.remove(labels);
    primitives.remove(points);
  };
}

/**
 * Base cartográfica: grade e nomes de lugares. Chamada depois do globo nítido, para não disputar banda com a
 * imagem. Qualquer falha deixa o globo sem esses detalhes, sem aviso (spec da exploração, §4).
 */
export function addMapDetails(widget: CesiumWidget): () => void {
  let isStopped = false;
  const cleanups: (() => void)[] = [];
  const keep = (cleanup: () => void) => {
    if (isStopped) cleanup();
    else cleanups.push(cleanup);
  };

  // Visível na tela, ao lado dos créditos da imagem (a spec exige atribuição de dados na interface).
  widget.creditDisplay.addStaticCredit(new Credit("Natural Earth", true));
  addGraticule(widget)
    .then(keep)
    .catch((error: unknown) => console.warn("[globe] grade indisponível", error));
  fetch(LABELS_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((data: unknown) => {
      if (isStopped || widget.isDestroyed()) return;
      const started = performance.now();
      keep(addPlaceLabels(widget, parsePlaceLabels(data)));
      console.info(`[globe] nomes de lugares em ${Math.round(performance.now() - started)} ms`);
    })
    .catch((error: unknown) => console.warn("[globe] nomes de lugares indisponíveis", error));

  return () => {
    isStopped = true;
    for (const cleanup of cleanups) cleanup();
  };
}
