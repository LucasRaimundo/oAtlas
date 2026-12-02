/** Posição e orientação da câmera do globo, para voltar ao mesmo ponto depois de ler uma página. */
export type CameraView = {
  longitude: number;
  latitude: number;
  /** Altura acima do elipsoide, em metros. */
  height: number;
  /** Direção e inclinação, em radianos. */
  heading: number;
  pitch: number;
};

export const SAVED_CAMERA_KEY = "atlas:globo:camera";

const MIN_HEIGHT_M = 1;
const MAX_HEIGHT_M = 50_000_000;

const isNumberIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

/** Lê a câmera guardada; qualquer coisa fora do formato (outra versão, edição manual) vira `null`. */
export function parseCameraView(raw: string | null): CameraView | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { longitude, latitude, height, heading, pitch } = data as Record<string, unknown>;
  if (
    !isNumberIn(longitude, -180, 180) ||
    !isNumberIn(latitude, -90, 90) ||
    !isNumberIn(height, MIN_HEIGHT_M, MAX_HEIGHT_M) ||
    !isNumberIn(heading, -2 * Math.PI, 2 * Math.PI) ||
    !isNumberIn(pitch, -Math.PI, Math.PI)
  ) {
    return null;
  }
  return { longitude, latitude, height, heading, pitch };
}

/** Lê do `sessionStorage`; bloqueado ou indisponível (modo privado, política do navegador) é o mesmo que vazio. */
export function readSavedCamera(storage: Pick<Storage, "getItem"> | undefined): CameraView | null {
  try {
    return parseCameraView(storage?.getItem(SAVED_CAMERA_KEY) ?? null);
  } catch {
    return null;
  }
}

export function saveCamera(storage: Pick<Storage, "setItem"> | undefined, camera: CameraView): void {
  try {
    storage?.setItem(SAVED_CAMERA_KEY, JSON.stringify(camera));
  } catch {
    // Sem armazenamento, a volta começa na câmera inicial: perde-se só a conveniência.
  }
}
