import { Cartesian2, Cartesian3, SceneTransforms, type CesiumWidget } from "cesium";

import type { GlobeFrame } from "@/domain/geography/globe";

/**
 * Entrega a cada quadro a câmera e uma projeção de pontos para a tela. As posições cartesianas de cada ponto
 * ficam guardadas: com a câmera girando, os mesmos pontos são projetados a cada quadro.
 */
export function frameSource(widget: CesiumWidget) {
  const { scene } = widget;
  const positions = new Map<string, Cartesian3>();
  const scratch = new Cartesian2();
  const listeners = new Set<(frame: GlobeFrame) => void>();

  const frame: GlobeFrame = {
    cameraHeight: 0,
    camera: { x: 0, y: 0, z: 0 },
    project(longitude, latitude) {
      const key = `${longitude},${latitude}`;
      let position = positions.get(key);
      if (!position) {
        position = Cartesian3.fromDegrees(longitude, latitude);
        positions.set(key, position);
      }
      const window = SceneTransforms.worldToWindowCoordinates(scene, position, scratch);
      return window ? { x: window.x, y: window.y } : null;
    },
  };

  const removePostRender = scene.postRender.addEventListener(() => {
    if (listeners.size === 0) return;
    const { camera } = scene;
    frame.cameraHeight = camera.positionCartographic.height;
    frame.camera = { x: camera.positionWC.x, y: camera.positionWC.y, z: camera.positionWC.z };
    for (const listener of listeners) listener(frame);
  });

  return {
    onFrame(listener: (frame: GlobeFrame) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    stop() {
      listeners.clear();
      removePostRender();
    },
  };
}
