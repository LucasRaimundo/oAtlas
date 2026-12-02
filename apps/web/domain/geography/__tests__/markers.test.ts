import { describe, expect, it } from "vitest";

import {
  aimBeside,
  boundsOf,
  distanceKm,
  groupMarkers,
  isFacingCamera,
  isSameCity,
  isTierVisible,
  isUnderSelectedLabel,
  selectionHeight,
  showsLabel,
  surfacePoint,
  type GlobeMarker,
  type MarkerTier,
} from "../markers";

const marker = (slug: string, tier: MarkerTier, longitude: number, latitude: number): GlobeMarker => ({
  slug,
  name: slug,
  entityType: "place",
  tier,
  longitude,
  latitude,
});

// Dados reais do ortelius: Roma, Império Romano, Augusto e Júlio César ficam a poucos km uns dos outros.
const roma = marker("Roma", "principal", 12.4766, 41.899);
const imperio = marker("Império Romano", "principal", 12.4545, 41.9321);
const augusto = marker("Augusto", "secundario", 12.4685, 41.9043);
const alesia = marker("Alésia", "principal", 4.5003, 47.5372);
const alexandria = marker("Marco Antônio", "secundario", 29.8943, 31.1973);

describe("isFacingCamera", () => {
  const above = (longitude: number, latitude: number, height: number) => {
    const p = surfacePoint(longitude, latitude);
    const scale = 1 + height / 6_378_137;
    return { x: p.x * scale, y: p.y * scale, z: p.z * scale };
  };

  it("shows a point under the camera and hides the one on the far side of the Earth", () => {
    const camera = above(20, 30, 11_000_000);

    expect(isFacingCamera(roma.longitude, roma.latitude, camera)).toBe(true);
    expect(isFacingCamera(-160, -30, camera)).toBe(false);
  });

  it("hides what is past the horizon even on the same hemisphere when the camera is low", () => {
    const camera = above(12.5, 41.9, 300_000);

    expect(isFacingCamera(13, 42, camera)).toBe(true);
    expect(isFacingCamera(29.9, 31.2, camera)).toBe(false);
  });
});

describe("visibility by tier", () => {
  it.each([
    ["principal", 20_000_000, true, true],
    ["especial", 20_000_000, true, true],
    ["secundario", 20_000_000, false, false],
    ["secundario", 3_000_000, true, false],
    ["secundario", 1_000_000, true, true],
  ] as const)("%s at %i m: visible %s, label %s", (tier, height, visible, label) => {
    expect(isTierVisible(tier, height)).toBe(visible);
    expect(showsLabel(tier, height)).toBe(label);
  });
});

describe("groupMarkers", () => {
  it("joins markers closer than the radius, anchored on the highest priority one", () => {
    const groups = groupMarkers([
      { marker: augusto, x: 500, y: 300 },
      { marker: roma, x: 510, y: 305 },
      { marker: alesia, x: 300, y: 200 },
      { marker: imperio, x: 540, y: 300 },
    ]);

    expect(groups.map((g) => g.members.map((m) => m.slug))).toEqual([
      ["Alésia"],
      ["Império Romano", "Roma", "Augusto"],
    ]);
    expect(groups[1]).toMatchObject({ x: 540, y: 300 });
  });

  it("keeps markers apart when there is room on screen", () => {
    const groups = groupMarkers([
      { marker: roma, x: 100, y: 100 },
      { marker: imperio, x: 160, y: 100 },
    ]);

    expect(groups).toHaveLength(2);
  });
});

describe("same city", () => {
  it("measures the real distances between the Rome markers", () => {
    expect(distanceKm(roma, imperio)).toBeCloseTo(4, 0);
    expect(distanceKm(roma, alesia)).toBeCloseTo(888, -1);
  });

  it("turns Rome into a list and keeps Alésia and Alexandria apart", () => {
    expect(isSameCity([roma, imperio, augusto])).toBe(true);
    expect(isSameCity([roma, alesia])).toBe(false);
    expect(isSameCity([alexandria])).toBe(true);
  });
});

describe("boundsOf", () => {
  it("is the rectangle around the members", () => {
    expect(boundsOf([roma, alesia])).toEqual({ west: 4.5003, south: 41.899, east: 12.4766, north: 47.5372 });
  });
});

describe("selectionHeight", () => {
  it("comes down to the region but never pulls a closer camera away", () => {
    expect(selectionHeight(11_000_000)).toBe(1_500_000);
    expect(selectionHeight(60_000)).toBe(60_000);
  });
});

describe("isUnderSelectedLabel", () => {
  const selected = { x: 700, y: 450 };

  it.each([
    [{ x: 730, y: 452 }, true],
    [{ x: 900, y: 470 }, true],
    [{ x: 960, y: 450 }, false],
    [{ x: 560, y: 455 }, true],
    [{ x: 400, y: 450 }, false],
    [{ x: 730, y: 500 }, false],
  ])("a neighbour at %j collides with the selected label: %s", (other, expected) => {
    expect(isUnderSelectedLabel(selected, other)).toBe(expected);
  });
});

describe("aimBeside", () => {
  const view = { height: 1_500_000, width: 1440, screenHeight: 900, fieldOfView: Math.PI / 3 };

  it("aims east of the point so it sits in the middle of the area left of the panel", () => {
    const aim = aimBeside({ longitude: 4.5, latitude: 47.54 }, view, { right: 444, bottom: 0 });

    // 1.500 km de altura e 60° na largura: ~1.203 m por px; 222 px ≈ 267 km ≈ 3,55° de longitude a 47,5° N.
    expect(aim.longitude).toBeCloseTo(8.05, 1);
    expect(aim.latitude).toBe(47.54);
  });

  it("aims south of the point when a sheet covers the bottom on a phone", () => {
    const phone = { height: 1_500_000, width: 390, screenHeight: 844, fieldOfView: Math.PI / 3 };
    const aim = aimBeside({ longitude: 12.48, latitude: 41.9 }, phone, { right: 0, bottom: 506 });

    expect(aim.longitude).toBe(12.48);
    expect(aim.latitude).toBeLessThan(41.9 - 2);
  });

  it("leaves the aim alone when nothing covers the globe", () => {
    expect(aimBeside({ longitude: 10, latitude: 45 }, view, { right: 0, bottom: 0 })).toEqual({ longitude: 10, latitude: 45 });
  });
});
