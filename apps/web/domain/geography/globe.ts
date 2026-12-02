import type { CameraView } from "./camera";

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

export type GeoBounds = { west: number; south: number; east: number; north: number };

export interface GlobeHandle {
  destroy(): void;
  /** Chama `listener` depois de cada quadro desenhado; devolve a função que para de chamar. */
  onFrame(listener: (frame: GlobeFrame) => void): () => void;
  /** Voa até ficar sobre o ponto, à altura dada (m). A rotação automática para durante o voo. */
  flyTo(target: { longitude: number; latitude: number; height: number }): void;
  /** Voa até enquadrar o retângulo (graus). */
  flyToBounds(bounds: GeoBounds): void;
  /** Segura a rotação automática (por exemplo, com uma entidade selecionada); ao soltar, ela volta após uma pausa. */
  holdRotation(held: boolean): void;
  /** Câmera atual, para guardar e voltar a ela depois. */
  getCamera(): CameraView;
}

export interface GlobeOptions {
  /** Começa nesta câmera em vez da inicial (por exemplo, a guardada ao sair para uma página). */
  initialCamera?: CameraView;
}

export type CreateGlobe = (
  container: HTMLElement,
  callbacks: GlobeCallbacks,
  options?: GlobeOptions,
) => Promise<GlobeHandle>;
