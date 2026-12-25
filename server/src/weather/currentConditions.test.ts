import { afterEach, describe, expect, it, vi } from "vitest";
import { FallbackCurrentProvider } from "./fallbackProvider.ts";
import { conditionFromWmo } from "./openMeteo.ts";
import { conditionFromOpenWeather, OpenWeatherProvider } from "./openWeather.ts";
import type { CurrentConditions, Location } from "./types.ts";

const capeTown: Location = { id: null, name: "Cape Town", region: null, country: null, countryCode: null, latitude: -33.9, longitude: 18.4 };

afterEach(() => vi.restoreAllMocks());

describe("OpenWeatherProvider", () => {
  it("converts units and reads day or night from the icon", async () => {
    const fetchFn = vi.fn(async (_url: string) =>
      Response.json({
        weather: [{ id: 501, icon: "10n" }],
        main: { temp: 14.2, feels_like: 13, humidity: 88, pressure: 1012 },
        wind: { speed: 5, deg: 200, gust: 10 },
        visibility: 10000,
      }),
    );
    const current = await new OpenWeatherProvider("secret", fetchFn as typeof fetch).getCurrent(capeTown);
    expect(current).toEqual({
      temperatureC: 14.2,
      feelsLikeC: 13,
      humidity: 88,
      windKmh: 18,
      windDirectionDeg: 200,
      windGustKmh: 36,
      dewPointC: null,
      pressureHpa: 1012,
      visibilityKm: 10,
      uvIndex: null,
      condition: "RAIN",
      isDay: false,
      source: "OpenWeather",
    });
    expect(String(fetchFn.mock.calls[0]?.[0])).toContain("appid=secret");
  });

  it("keeps the key out of the error message", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 401 }));
    const error = await new OpenWeatherProvider("secret", fetchFn as typeof fetch).getCurrent(capeTown).catch((e) => e);
    expect(error.name).toBe("WeatherProviderError");
    expect(error.message).not.toContain("secret");
  });
});

describe("FallbackCurrentProvider", () => {
  const reading = { source: "backup" } as CurrentConditions;

  it("uses the fallback when the primary fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const provider = new FallbackCurrentProvider(
      { getCurrent: () => Promise.reject(new Error("401")) },
      { getCurrent: async () => reading },
    );
    expect(await provider.getCurrent(capeTown)).toBe(reading);
  });

  it("prefers the primary's values and fills its gaps from the fallback", async () => {
    const provider = new FallbackCurrentProvider(
      { getCurrent: async () => ({ temperatureC: 20, dewPointC: null, source: "primary" }) as CurrentConditions },
      { getCurrent: async () => ({ temperatureC: 18, dewPointC: 9, source: "backup" }) as CurrentConditions },
    );
    expect(await provider.getCurrent(capeTown)).toEqual({ temperatureC: 20, dewPointC: 9, source: "primary" });
  });

  it("still uses the primary when the fallback fails", async () => {
    const provider = new FallbackCurrentProvider(
      { getCurrent: async () => reading },
      { getCurrent: () => Promise.reject(new Error("down")) },
    );
    expect(await provider.getCurrent(capeTown)).toBe(reading);
  });
});

describe("condition mapping", () => {
  it.each([
    [0, "CLEAR"], [2, "PARTLY_CLOUDY"], [3, "CLOUDY"], [45, "FOG"], [53, "DRIZZLE"],
    [63, "RAIN"], [81, "RAIN"], [75, "SNOW"], [86, "SNOW"], [95, "THUNDERSTORM"],
  ])("maps WMO code %i to %s", (code, condition) => {
    expect(conditionFromWmo(code)).toBe(condition);
  });

  it.each([
    [211, "THUNDERSTORM"], [301, "DRIZZLE"], [502, "RAIN"], [601, "SNOW"], [741, "FOG"],
    [800, "CLEAR"], [802, "PARTLY_CLOUDY"], [804, "CLOUDY"],
  ])("maps OpenWeather id %i to %s", (id, condition) => {
    expect(conditionFromOpenWeather(id)).toBe(condition);
  });
});

describe("OpenMeteoProvider.findLocationById", () => {
  it("returns null for an id the geocoder doesn't know", async () => {
    const { OpenMeteoProvider } = await import("./openMeteo.ts");
    const fetchFn = vi.fn(async (_url: string) => Response.json({ error: true, reason: "Not found" }, { status: 404 }));
    expect(await new OpenMeteoProvider(fetchFn as typeof fetch).findLocationById("1")).toBeNull();
  });
});
