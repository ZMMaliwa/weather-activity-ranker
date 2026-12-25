import { afterEach, describe, expect, it, vi } from "vitest";
import { degrees, toFahrenheit } from "./format.ts";
import { loadUnit } from "./state/units.tsx";

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("degrees", () => {
  it.each([
    [24, "C", "24°"],
    [24, "F", "75°"],
    [0, "F", "32°"],
    [-40, "F", "-40°"],
    [-6.4, "C", "-6°"],
  ] as const)("shows %f °C as %s %s", (celsius, unit, shown) => {
    expect(degrees(celsius, unit)).toBe(shown);
  });

  it("converts exactly before rounding", () => {
    expect(toFahrenheit(100)).toBe(212);
  });
});

describe("loadUnit", () => {
  it("keeps a saved choice", () => {
    localStorage.setItem("weather-activity-ranker:temperature-unit", "F");
    expect(loadUnit()).toBe("F");
  });

  it("defaults to Celsius, even for a US browser", () => {
    vi.stubGlobal("navigator", { language: "en-US" });
    expect(loadUnit()).toBe("C");
  });

  it("ignores a stored value it doesn't recognise", () => {
    localStorage.setItem("weather-activity-ranker:temperature-unit", "K");
    expect(loadUnit()).toBe("C");
  });
});
