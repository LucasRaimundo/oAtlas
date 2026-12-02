import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { buildLabels, cityLabels, countryLabels } from "../geo-labels.mjs";

const country = (properties: Record<string, unknown>) => ({ type: "Feature", properties, geometry: null });
const city = (properties: Record<string, unknown>, coordinates: [number, number]) => ({
  type: "Feature",
  properties,
  geometry: { type: "Point", coordinates },
});

describe("countryLabels", () => {
  it("uses the Portuguese name, the label point and the minimum zoom, rounded and sorted", () => {
    const labels = countryLabels({
      features: [
        country({ NAME: "Italy", NAME_PT: "Itália", LABEL_X: 11.076907, LABEL_Y: 44.732482, MIN_LABEL: 2 }),
        country({ NAME: "Egypt", NAME_PT: "Egito", LABEL_X: 29.445837, LABEL_Y: 26.186173, MIN_LABEL: 1.7 }),
        country({ NAME: "Algeria", NAME_PT: "Argélia", LABEL_X: 2.808241, LABEL_Y: 27.397406, MIN_LABEL: 1.7 }),
      ],
    });

    expect(labels).toEqual([
      ["Argélia", 2.81, 27.4, 1.7],
      ["Egito", 29.45, 26.19, 1.7],
      ["Itália", 11.08, 44.73, 2],
    ]);
  });

  it("falls back to the original name when there is no Portuguese one", () => {
    const [label] = countryLabels({
      features: [country({ NAME: "Kosovo", NAME_PT: null, LABEL_X: 20.9, LABEL_Y: 42.6, MIN_LABEL: 5 })],
    });

    expect(label[0]).toBe("Kosovo");
  });
});

describe("cityLabels", () => {
  it("uses the point geometry and the minimum zoom", () => {
    expect(cityLabels({ features: [city({ NAME: "Rome", NAME_PT: "Roma", MIN_ZOOM: 2.7 }, [12.481, 41.898])] })).toEqual([
      ["Roma", 12.48, 41.9, 2.7],
    ]);
  });
});

describe("buildLabels", () => {
  it("adds the continents, always visible, and the source", () => {
    const labels = buildLabels({ countries: { features: [] }, cities: { features: [] } });

    expect(labels.source).toContain("Natural Earth");
    expect(labels.continents).toContainEqual(["Europa", 15, 52, 0]);
  });
});

describe("public/geo/labels.json", () => {
  const raw = readFileSync(new URL("../../public/geo/labels.json", import.meta.url), "utf8");
  const labels = JSON.parse(raw) as Record<string, unknown>;

  it("stays small: it is fetched by every visitor after the globe gets sharp", () => {
    expect(raw.length).toBeLessThan(80_000);
  });

  it.each(["continents", "countries", "cities"])("has %s as [name, lon, lat, zoom] inside the world", (kind) => {
    const items = labels[kind] as unknown[];

    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      const [name, longitude, latitude, zoom] = item as [string, number, number, number];
      expect(name.trim()).not.toBe("");
      expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
      expect(Math.abs(latitude)).toBeLessThanOrEqual(90);
      expect(zoom).toBeGreaterThanOrEqual(0);
    }
  });
});
