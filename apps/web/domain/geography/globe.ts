export type GlobeImagery = "satellite" | "fallback";
export type GlobeTerrain = "deferred" | "relief" | "unavailable";

export interface GlobeStatus {
  imagery: GlobeImagery;
  terrain: GlobeTerrain;
}

export interface GlobeCallbacks {
  onStatusChange(status: GlobeStatus): void;
  onInteractive(elapsedSinceNavigationMs: number): void;
  onSharp(elapsedSinceNavigationMs: number): void;
  onFailure(error: unknown): void;
}

export type ScreenPoint = { x: number; y: number };

/** O que a interface precisa saber do globo a cada quadro, sem depender do Cesium. */
export interface GlobeFrame {
  /** Altura da câmera acima do elipsoide, em metros. */
  cameraHeight: number;
  /** Posição da câmera em coordenadas cartesianas centradas na Terra (m). */
  camera: { x: number; y: number; z: number };
  /** Posição na tela (px CSS, relativa ao globo) de um ponto da superfície; `null` fora da projeção. */
  project(longitude: number, latitude: number): ScreenPoint | null;
}

export interface GlobeHandle {
  destroy(): void;
  /** Chama `listener` depois de cada quadro desenhado; devolve a função que para de chamar. */
  onFrame(listener: (frame: GlobeFrame) => void): () => void;
}

export type CreateGlobe = (container: HTMLElement, callbacks: GlobeCallbacks) => Promise<GlobeHandle>;
