import { describe, expect, it } from "vitest";

import { activeSectionIndex } from "../toc";

describe("activeSectionIndex", () => {
  const line = 140;

  it.each([
    [[400, 900, 1600], -1],
    [[140, 700, 1400], 0],
    [[-800, 120, 900], 1],
    [[-2000, -900, -10], 2],
  ])("with section tops %j the active one is %i", (tops, expected) => {
    expect(activeSectionIndex(tops, { line, atBottom: false })).toBe(expected);
  });

  it("marks the last section at the end of the page even if it never reaches the line", () => {
    expect(activeSectionIndex([-900, -200, 400], { line, atBottom: true })).toBe(2);
  });

  it("has nothing to mark without sections", () => {
    expect(activeSectionIndex([], { line, atBottom: true })).toBe(-1);
  });
});
