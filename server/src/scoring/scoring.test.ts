import { describe, expect, it } from "vitest";
import type { DayWeather } from "../weather/types.ts";
import { ramp } from "./ramp.ts";
import { indoorSightseeing, outdoorSightseeing } from "./sightseeing.ts";
import { skiing } from "./skiing.ts";
import { surfing } from "./surfing.ts";

const niceDay: DayWeather = {
  date: "2026-01-01",
  condition: "CLEAR",
  tempMaxC: 23,
  tempMinC: 15,
  precipitationMm: 0,
  precipitationChance: 0,
  snowfallCm: 0,
  snowDepthCm: 0,
  windMaxKmh: 12,
  sunshineHours: 10,
  uvIndexMax: 6,
  sunrise: null,
  sunset: null,
  waves: null,
};
const day = (overrides: Partial<DayWeather> = {}): DayWeather => ({ ...niceDay, ...overrides });

describe("ramp", () => {
  it("clamps outside the range and works in both directions", () => {
    expect(ramp(-5, 0, 10)).toBe(0);
    expect(ramp(5, 0, 10)).toBe(0.5);
    expect(ramp(50, 0, 10)).toBe(1);
    expect(ramp(2, 10, 0)).toBe(0.8);
  });
});

describe("skiing", () => {
  const powder = day({ snowDepthCm: 120, snowfallCm: 15, tempMaxC: -4 });

  it("scores 0 without snow, however cold", () => {
    expect(skiing.scoreDay(day({ tempMaxC: -10 })).score).toBe(0);
  });
  it("scores a cold day with deep fresh snow at 100", () => {
    expect(skiing.scoreDay(powder).score).toBe(100);
  });
  it("drops to 0 in a gale", () => {
    expect(skiing.scoreDay({ ...powder, windMaxKmh: 80 })).toMatchObject({ score: 0, reason: "Strong wind" });
  });
});

describe("surfing", () => {
  const waves = { heightM: 1.8, periodS: 13 };

  it("is not scored, rather than 0, without wave data", () => {
    expect(surfing.scoreDay(day()).score).toBeNull();
  });
  it("rewards clean, mid-sized waves", () => {
    expect(surfing.scoreDay(day({ waves })).score).toBe(100);
  });
  it("penalises both flat and huge seas", () => {
    expect(surfing.scoreDay(day({ waves: { ...waves, heightM: 0.2 } }))).toMatchObject({
      score: 0,
      reason: "Waves too small",
    });
    expect(surfing.scoreDay(day({ waves: { ...waves, heightM: 6 } }))).toMatchObject({
      score: 0,
      reason: "Waves dangerously big",
    });
  });
});

describe("sightseeing", () => {
  it("prefers outdoors on a nice day and indoors on a wet one", () => {
    const wet = day({ precipitationMm: 15, sunshineHours: 0 });
    expect(outdoorSightseeing.scoreDay(day()).score).toBe(100);
    expect(indoorSightseeing.scoreDay(day()).score).toBe(50);
    expect(outdoorSightseeing.scoreDay(wet).score).toBe(0);
    expect(indoorSightseeing.scoreDay(wet).score).toBe(90);
  });
  it("explains a sunny day that has a wet moment without contradicting the forecast", () => {
    expect(outdoorSightseeing.scoreDay(day({ condition: "DRIZZLE", precipitationMm: 0.3 })).explanation).toBe(
      "It will be mostly sunny, with a little rain at times. The temperature will be comfortable.",
    );
    expect(outdoorSightseeing.scoreDay(day({ sunshineHours: 1, tempMaxC: 11 })).explanation).toBe(
      "It will be cloudy, and mostly dry. It will be cool, so dress warmly.",
    );
  });
  it("says whether the temperature problem is heat or cold", () => {
    expect(outdoorSightseeing.scoreDay(day({ tempMaxC: 39 })).reason).toBe("Very hot");
    expect(outdoorSightseeing.scoreDay(day({ tempMaxC: 1 })).reason).toBe("Very cold");
  });
});
