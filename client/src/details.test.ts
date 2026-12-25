import { describe, expect, it } from "vitest";
import type { DayForecast, HourForecast } from "./api/place.ts";
import {
  compassPoint,
  hourlyItems,
  hourlySummary,
  humidityNote,
  precipitationNote,
  temperatureColor,
  uvNote,
  visibilityLevel,
  weekVerdict,
} from "./details.ts";

const hour = (time: string, extra: Partial<HourForecast> = {}): HourForecast => ({
  time,
  temperatureC: 20,
  condition: "CLEAR",
  precipitationChance: 0,
  uvIndex: 0,
  isDay: true,
  ...extra,
});
const day = (date: string, extra: Partial<DayForecast> = {}): DayForecast => ({
  date,
  condition: "CLEAR",
  tempMaxC: 25,
  tempMinC: 15,
  precipitationMm: 0,
  precipitationChance: 0,
  uvIndexMax: 5,
  sunrise: `${date}T06:00`,
  sunset: `${date}T19:30`,
  ...extra,
});

it("names compass points, wrapping round past north", () => {
  expect([0, 44, 90, 200, 350, -90].map(compassPoint)).toEqual(["N", "NE", "E", "S", "N", "W"]);
});

describe("uvNote", () => {
  it("says until when, if the UV is already high", () => {
    expect(uvNote([hour("2026-01-01T11:00", { uvIndex: 6 }), hour("2026-01-01T15:00", { uvIndex: 3 })])).toBe(
      "Use sun protection until 16:00.",
    );
  });
  it("gives a window, if it's still to come", () => {
    expect(uvNote([hour("2026-01-01T07:00"), hour("2026-01-01T10:00", { uvIndex: 4 }), hour("2026-01-01T14:00", { uvIndex: 4 })])).toBe(
      "Use sun protection 10:00–15:00.",
    );
  });
  it("ignores tomorrow", () => {
    expect(uvNote([hour("2026-01-01T20:00"), hour("2026-01-02T11:00", { uvIndex: 8 })])).toBe("Low for the rest of the day.");
  });
});

it("slots sunrise and sunset into the hours where they fall", () => {
  const hours = ["2026-01-01T18:00", "2026-01-01T19:00", "2026-01-01T20:00"].map((t) => hour(t));
  const items = hourlyItems(hours, [day("2026-01-01"), day("2026-01-02")]);
  expect(items.map((i) => (i.kind === "hour" ? i.hour.time.slice(11) : i.event))).toEqual(["18:00", "19:00", "sunset", "20:00"]);
});

it("leaves polar sun times out", () => {
  const hours = [hour("2026-01-01T00:00"), hour("2026-01-01T01:00")];
  expect(hourlyItems(hours, [day("2026-01-01", { sunrise: "2026-01-01T00:00", sunset: "2026-01-01T00:00" })])).toHaveLength(2);
});

it("summarises the next rain and strong gusts", () => {
  const hours = [hour("2026-01-01T10:00"), hour("2026-01-01T13:00", { precipitationChance: 70, condition: "RAIN" })];
  expect(hourlySummary(hours, 45)).toBe("Rain expected around 13:00. Wind gusts are up to 45 km/h.");
  expect(hourlySummary([hour("2026-01-01T10:00")], 10)).toBe("No rain expected in the next 24 hours.");
});

it("points to the next wet day", () => {
  expect(precipitationNote([day("2026-01-01"), day("2026-01-02"), day("2026-01-03", { precipitationMm: 6.4 })])).toBe(
    "6 mm expected on Saturday.",
  );
  expect(precipitationNote([day("2026-01-01"), day("2026-01-02")])).toBe("None expected in the next 2 days.");
});

it("colours temperatures from cold blue to hot red", () => {
  expect(temperatureColor(-20)).toBe("rgb(94, 92, 230)");
  expect(temperatureColor(24)).toBe("rgb(255, 214, 10)");
  expect(temperatureColor(50)).toBe("rgb(255, 69, 58)");
});

it("sums the week up from the top-ranked activity", () => {
  const ranked = (score: number | null) => [
    { activity: "SURFING" as const, averageScore: score, days: [] },
    { activity: "SKIING" as const, averageScore: null, days: [] },
  ];
  expect(weekVerdict(ranked(82))).toBe("Great week for surfing");
  expect(weekVerdict(ranked(55))).toBe("Decent week for surfing");
  expect(weekVerdict(ranked(20))).toBe("Tough week. Surfing is your best bet");
  expect(weekVerdict(ranked(null))).toBeNull();
  expect(weekVerdict([{ activity: "INDOOR_SIGHTSEEING", averageScore: 88, days: [] }])).toBe("Best spent indoors this week");
});

describe("visibilityLevel", () => {
  it.each([
    [42, "Clear"],
    [10, "Clear"],
    [6, "Light haze"],
    [2, "Hazy"],
    [0.4, "Foggy"],
  ])("calls %f km %s", (km, level) => {
    expect(visibilityLevel(km)).toBe(level);
  });
});

describe("humidityNote", () => {
  it.each([
    [92, "Very humid. The air feels heavy."],
    [70, "Humid, but comfortable."],
    [56, "Comfortable humidity."],
    [20, "Dry air. Stay hydrated."],
  ])("describes %i%%", (percent, note) => {
    expect(humidityNote(percent)).toBe(note);
  });
});
