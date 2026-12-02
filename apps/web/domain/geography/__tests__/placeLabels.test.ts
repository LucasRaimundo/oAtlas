import { describe, expect, it } from "vitest";

import { GRID_MAX_OPACITY, gridOpacity, heightForZoom, parsePlaceLabels } from "../placeLabels";

describe("heightForZoom", () => {
  it("halves the visible height at each zoom level", () => {
    expect(heightForZoom(2)).toBe(12_000_000);
    expect(heightForZoom(3)).toBe(6_000_000);
    expect(heightForZoom(2.7)).toBeCloseTo(7_387_000, -3);
  });
});

describe("parsePlaceLabels", () => {
  const file = {
    source: "Natural Earth",
    continents: [["Europa", 15, 52, 0]],
    countries: [["Itália", 11.08, 44.73, 2]],
    cities: [["Roma", 12.48, 41.9, 2.7]],
  };

  it("turns each item into a label with the heights where it shows", () => {
    const [europa, italia, roma] = parsePlaceLabels(file);

    expect(europa).toEqual({
      kind: "continent",
      name: "Europa",
      longitude: 15,
      latitude: 52,
      maxHeight: Number.POSITIVE_INFINITY,
      minHeight: 3_500_000,
    });
    expect(italia).toMatchObject({ kind: "country", maxHeight: 12_000_000, minHeight: 0 });
    expect(roma).toMatchObject({ kind: "city", name: "Roma", minHeight: 0 });
  });

  it("rejects a file out of shape, so the globe goes on without names", () => {
    expect(() => parsePlaceLabels({ ...file, cities: [["Roma", 12.48]] })).toThrow();
    expect(() => parsePlaceLabels("<html>")).toThrow();
  });
});

describe("gridOpacity", () => {
  it.each([
    [20_000_000, GRID_MAX_OPACITY],
    [8_000_000, GRID_MAX_OPACITY],
    [2_500_000, 0],
    [300, 0],
  ])("at %i m it is %f", (height, opacity) => {
    expect(gridOpacity(height)).toBeCloseTo(opacity);
  });

  it("fades in between", () => {
    const middle = gridOpacity(5_250_000);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(GRID_MAX_OPACITY);
  });
});
