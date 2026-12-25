import { describe, expect, it } from "vitest";
import { localMinutes, phaseOf, sceneFor } from "./sky.ts";

describe("phaseOf", () => {
  const rise = "2026-01-01T06:00";
  const set = "2026-01-01T19:00";
  it.each([
    [3 * 60, "night"],
    [6 * 60 + 20, "dawn"],
    [12 * 60, "day"],
    [18 * 60 + 45, "dusk"],
    [22 * 60, "night"],
  ])("at minute %i it's %s", (minute, phase) => {
    expect(phaseOf(minute, rise, set, true)).toBe(phase);
  });

  it("falls back to the provider's day/night flag without sun times", () => {
    expect(phaseOf(12 * 60, null, null, false)).toBe("night");
  });

  it("treats a polar night, where sunrise and sunset are both midnight, as night", () => {
    expect(phaseOf(10, "2026-12-25T00:00", "2026-12-25T00:00", false)).toBe("night");
  });
});

it("uses the place's time zone, not the browser's", () => {
  const midnightUtc = Date.UTC(2026, 0, 1, 0, 0);
  expect(localMinutes(9 * 3600, midnightUtc)).toBe(9 * 60); // Tokyo
  expect(localMinutes(-5 * 3600, midnightUtc)).toBe(19 * 60); // New York, the evening before
});

describe("sceneFor", () => {
  it("draws a rainy night as dark clouds with rain and no stars", () => {
    expect(sceneFor("RAIN", "night")).toMatchObject({
      darkClouds: true,
      precipitation: "rain",
      stars: false,
      moon: false,
    });
  });

  it("shows stars and the moon on a clear night, the sun on a clear day", () => {
    expect(sceneFor("CLEAR", "night")).toMatchObject({ stars: true, moon: true, sun: false, clouds: 0 });
    expect(sceneFor("CLEAR", "day")).toMatchObject({ stars: false, sun: true });
  });

  it("adds lightning to storms", () => {
    expect(sceneFor("THUNDERSTORM", "day").lightning).toBe(true);
  });
});
