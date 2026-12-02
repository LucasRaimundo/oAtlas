import { Cartesian3, Cartesian4, Matrix4, type CesiumWidget } from "cesium";

import type { GlobeFrame } from "@/domain/geography/globe";

/**
 * Entrega a cada quadro a câmera e uma projeção de pontos para a tela. A matriz visão × projeção é montada uma
 * vez por quadro e cada ponto custa uma multiplicação: o `SceneTransforms.worldToWindowCoordinates` do Cesium é
 * genérico (2D, Columbus, ajustes de pixel) e pesava no orçamento de 1 ms por quadro com 100 marcadores.
 */
export function frameSource(widget: CesiumWidget) {
  const { scene, canvas } = widget;
  const positions = new Map<string, Cartesian3>();
  const viewProjection = new Matrix4();
  const homogeneous = new Cartesian4(0, 0, 0, 1);
  const clip = new Cartesian4();
  const listeners = new Set<(frame: GlobeFrame) => void>();
  let width = 0;
  let height = 0;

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
      homogeneous.x = position.x;
      homogeneous.y = position.y;
      homogeneous.z = position.z;
      Matrix4.multiplyByVector(viewProjection, homogeneous, clip);
      if (clip.w <= 0) return null;
      return { x: ((clip.x / clip.w + 1) / 2) * width, y: ((1 - clip.y / clip.w) / 2) * height };
    },
  };

  const removePostRender = scene.postRender.addEventListener(() => {
    if (listeners.size === 0) return;
    const { camera } = scene;
    Matrix4.multiply(camera.frustum.projectionMatrix, camera.viewMatrix, viewProjection);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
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
