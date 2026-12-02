import { describe, expect, it } from "vitest";

import { parseCameraView, readSavedCamera, SAVED_CAMERA_KEY, saveCamera, type CameraView } from "../camera";

const roma: CameraView = { longitude: 18.1, latitude: 41.9, height: 1_500_000, heading: 0, pitch: -Math.PI / 2 };

describe("parseCameraView", () => {
  it("reads back what was saved", () => {
    expect(parseCameraView(JSON.stringify(roma))).toEqual(roma);
  });

  it.each([
    ["nothing", null],
    ["not JSON", "{roma"],
    ["a number", "42"],
    ["a missing field", JSON.stringify({ ...roma, pitch: undefined })],
    ["a latitude past the pole", JSON.stringify({ ...roma, latitude: 95 })],
    ["a camera under the ground", JSON.stringify({ ...roma, height: -10 })],
    ["text where a number goes", JSON.stringify({ ...roma, height: "1500000" })],
  ])("ignores %s", (_case, raw) => {
    expect(parseCameraView(raw)).toBeNull();
  });
});

describe("saved camera in sessionStorage", () => {
  it("round-trips through the storage", () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
    };

    saveCamera(storage, roma);

    expect(memory.has(SAVED_CAMERA_KEY)).toBe(true);
    expect(readSavedCamera(storage)).toEqual(roma);
  });

  it("treats a blocked storage as empty instead of failing", () => {
    const blocked = {
      getItem: () => {
        throw new DOMException("bloqueado", "SecurityError");
      },
      setItem: () => {
        throw new DOMException("cheio", "QuotaExceededError");
      },
    };

    expect(() => saveCamera(blocked, roma)).not.toThrow();
    expect(readSavedCamera(blocked)).toBeNull();
    expect(readSavedCamera(undefined)).toBeNull();
  });
});
