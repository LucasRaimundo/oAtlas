import { describe, expect, it, vi } from "vitest";

import { getMarkers, MarkersUnavailableError } from "../markers";

const BASE_URL = "http://ortelius.test";

const roma = {
  slug: "roma",
  name: "Roma",
  entity_type: "place",
  marker_tier: "principal",
  coordinates: [12.48, 41.9],
  start_year: -752,
  end_year: null,
};

const respondingWith = (response: Response) => vi.fn<typeof fetch>(() => Promise.resolve(response));

describe("getMarkers", () => {
  it("returns the markers from the API", async () => {
    const fetchImpl = respondingWith(Response.json([roma]));

    await expect(getMarkers({ baseUrl: BASE_URL, fetchImpl })).resolves.toEqual([roma]);
    expect(String(fetchImpl.mock.calls[0][0])).toBe(`${BASE_URL}/v1/map/markers`);
  });

  it.each([
    ["API error", () => respondingWith(Response.json({ detail: "x" }, { status: 503 }))],
    ["not JSON", () => respondingWith(new Response("<html>"))],
    ["out of contract", () => respondingWith(Response.json([{ ...roma, marker_tier: "destaque" }]))],
    ["network failure", () => vi.fn<typeof fetch>(() => Promise.reject(new TypeError("fetch failed")))],
  ])("treats %s as unavailable markers", async (_case, makeFetch) => {
    await expect(getMarkers({ baseUrl: BASE_URL, fetchImpl: makeFetch() })).rejects.toBeInstanceOf(
      MarkersUnavailableError,
    );
  });

  it("is unavailable without the API address", async () => {
    await expect(getMarkers({ baseUrl: "" })).rejects.toBeInstanceOf(MarkersUnavailableError);
  });
});
