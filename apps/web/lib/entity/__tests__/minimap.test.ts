import { describe, expect, it } from "vitest";

import { minimapTiles } from "../minimap";

describe("minimapTiles", () => {
  it("covers the window around the point with level-2 tiles, rows counted from the south", () => {
    // Mântua (10,79° L, 45,16° N): x = 190,79° × 256/45 ≈ 1085,4 px; y = 44,84° × 256/45 ≈ 255,1 px.
    const tiles = minimapTiles([10.7914, 45.1564], { width: 340, height: 170 });

    expect(tiles.map((tile) => tile.src.replace("/cesium/Assets/Textures/NaturalEarthII/", ""))).toEqual([
      "2/3/3.jpg",
      "2/4/3.jpg",
      "2/3/2.jpg",
      "2/4/2.jpg",
    ]);
    const [northWest] = tiles;
    expect(northWest.left).toBeCloseTo(768 - 1085.4, 0);
    expect(northWest.top).toBeCloseTo(0 - 255.1, 0);
  });

  it("wraps around the antimeridian and skips rows beyond the poles", () => {
    const tiles = minimapTiles([179, 89], { width: 340, height: 170 });

    expect(new Set(tiles.map((tile) => tile.src.split("/").at(-2)))).toEqual(new Set(["7", "0"]));
    expect(tiles.every((tile) => tile.src.endsWith("/3.jpg"))).toBe(true);
  });

  it("scales the tiles to bring the region closer", () => {
    const [tile] = minimapTiles([12.4964, 41.9028], { width: 10, height: 10, scale: 2 });

    // Roma: x = 192,5° × 256/45 × 2 ≈ 2190 px, dentro da coluna 4 (2048–2560) de blocos de 512 px.
    expect(tile.src).toMatch(/\/2\/4\/2\.jpg$/);
    expect(tile.left).toBeCloseTo(2048 - 2190.2, 0);
  });
});
