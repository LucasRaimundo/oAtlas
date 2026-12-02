/**
 * Recorte da textura Natural Earth II que o Cesium já traz em `public/cesium` (domínio público, sem chamada
 * externa). Nível 2 do esquema geográfico: 8 × 4 blocos de 256 px, cada um com 45° × 45°; a origem (TMS) é o canto
 * inferior esquerdo, então a linha do arquivo cresce para o norte.
 */
export const TILE_SIZE = 256;
const LEVEL = 2;
const COLUMNS = 8;
const ROWS = 4;
const DEGREES_PER_TILE = 45;
const PIXELS_PER_DEGREE = TILE_SIZE / DEGREES_PER_TILE;
const TILE_ROOT = "/cesium/Assets/Textures/NaturalEarthII";

export type MinimapTile = { src: string; left: number; top: number };

/**
 * Blocos que cobrem uma janela de até `width` × `height` px (na escala dada) centrada no ponto. As posições são
 * relativas ao ponto: o componente as soma ao centro da caixa, que pode ter qualquer largura até `width`.
 */
export function minimapTiles(
  [longitude, latitude]: [number, number],
  { width, height, scale = 1 }: { width: number; height: number; scale?: number },
): MinimapTile[] {
  const size = TILE_SIZE * scale;
  const pointX = (longitude + 180) * PIXELS_PER_DEGREE * scale;
  const pointY = (90 - latitude) * PIXELS_PER_DEGREE * scale;
  const firstColumn = Math.floor((pointX - width / 2) / size);
  const lastColumn = Math.floor((pointX + width / 2) / size);
  const firstRow = Math.max(0, Math.floor((pointY - height / 2) / size));
  const lastRow = Math.min(ROWS - 1, Math.floor((pointY + height / 2) / size));

  const tiles: MinimapTile[] = [];
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      // Dá a volta no antimeridiano; acima dos polos não há bloco e fica o fundo.
      const fileColumn = ((column % COLUMNS) + COLUMNS) % COLUMNS;
      const fileRow = ROWS - 1 - row;
      tiles.push({
        src: `${TILE_ROOT}/${LEVEL}/${fileColumn}/${fileRow}.jpg`,
        left: column * size - pointX,
        top: row * size - pointY,
      });
    }
  }
  return tiles;
}
