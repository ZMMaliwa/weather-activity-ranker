import { afterEach, describe, expect, it, vi } from "vitest";
import { FallbackWeatherProvider } from "./fallbackProvider.ts";
import { conditionFromSymbol, MetNorwayForecasts } from "./metNorway.ts";
import { sunTimes } from "./sun.ts";
import { WeatherProviderError, type Location, type WeatherProvider } from "./types.ts";

afterEach(() => vi.restoreAllMocks());

const HOUR = 3_600_000;
const START = Date.parse("2026-01-01T08:00Z"); // 10:00 in Johannesburg
const capeTown: Location = {
  id: "1", name: "Cape Town", region: null, country: null, countryCode: "ZA",
  latitude: -33.92584, longitude: 18.42322, timezone: "Africa/Johannesburg",
};
const instant = { air_temperature: 20, relative_humidity: 61.4, wind_speed: 10, cloud_area_fraction: 50 };
const iso = (at: number) => new Date(at).toISOString().replace(".000", "");
// 48 hourly steps, then six-hourly ones, as MET sends them.
const timeseries = [
  ...Array.from({ length: 48 }, (_, i) => ({
    time: iso(START + i * HOUR),
    data: {
      instant: { details: instant },
      next_1_hours: { summary: { symbol_code: i === 2 ? "rain" : "clearsky_day" }, details: { precipitation_amount: i === 2 ? 4 : 0 } },
      next_6_hours: { summary: { symbol_code: "rain" }, details: { precipitation_amount: 4, air_temperature_max: 99 } },
    },
  })),
  ...Array.from({ length: 28 }, (_, i) => ({
    time: iso(START + (48 + i * 6) * HOUR),
    data: {
      instant: { details: instant },
      next_6_hours: { summary: { symbol_code: "snow" }, details: { precipitation_amount: 1, air_temperature_max: 28, air_temperature_min: 12 } },
    },
  })),
];

function backup(now = START + HOUR / 2) {
  const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ properties: { timeseries } }));
  const waves = async () => new Map([["2026-01-01", { heightM: 2, periodS: 10 }]]);
  return { fetchFn, provider: new MetNorwayForecasts("test-agent", waves, fetchFn as typeof fetch, () => now) };
}

describe("MetNorwayForecasts", () => {
  it("identifies the app and sends at most four decimals", async () => {
    const { fetchFn, provider } = backup();
    await provider.getForecast(capeTown);
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toContain("lat=-33.9258&lon=18.4232");
    expect(init?.headers).toEqual({ "User-Agent": "test-agent" });
  });

  it("gives seven local days and the next 24 hours", async () => {
    const forecast = await backup().provider.getForecast(capeTown);
    expect(forecast.utcOffsetSeconds).toBe(7200);
    expect(forecast.days).toHaveLength(7);
    expect(forecast.hours).toHaveLength(24);
    expect(forecast.hours[0]!.time).toBe("2026-01-01T10:00");
    expect(forecast.current).toMatchObject({ windKmh: 36, humidity: 61, isDay: true, condition: "CLEAR" });
  });

  it("counts rain once, and takes temperature ranges only from six-hour steps", async () => {
    const { days } = await backup().provider.getForecast(capeTown);
    expect(days[0]).toMatchObject({ precipitationMm: 4, condition: "RAIN", tempMaxC: 20, waves: { heightM: 2 } });
    expect(days[4]).toMatchObject({ precipitationMm: 4, tempMaxC: 28, tempMinC: 12, condition: "SNOW", waves: null });
    expect(days[4]!.snowfallCm).toBeCloseTo(2.8);
    expect(days[4]!.snowDepthCm).toBeNull();
    // Half cloud over about 14.4 hours of daylight.
    expect(days[1]!.sunshineHours).toBeCloseTo(7.2, 0);
  });

  it("skips hours that have already passed", async () => {
    const { hours } = await backup(START + 3.5 * HOUR).provider.getForecast(capeTown);
    expect(hours[0]!.time).toBe("2026-01-01T13:00");
  });

  it.each([
    ["clearsky_night", "CLEAR"], ["fair_day", "PARTLY_CLOUDY"], ["cloudy", "CLOUDY"], ["fog", "FOG"],
    ["lightrainshowers_day", "DRIZZLE"], ["heavyrain", "RAIN"], ["lightsleet", "SNOW"], ["rainandthunder", "THUNDERSTORM"],
  ])("maps %s to %s", (symbol, condition) => expect(conditionFromSymbol(symbol)).toBe(condition));
});

describe("sunTimes", () => {
  it("is within five minutes of the published times for Cape Town and Auckland", () => {
    const near = (actual: number | null, expected: string) =>
      expect(Math.abs(actual! - Date.parse(expected))).toBeLessThan(5 * 60_000);
    const cape = sunTimes("2026-01-01", -33.93, 18.42);
    near(cape.rise, "2026-01-01T03:38Z");
    near(cape.set, "2026-01-01T18:01Z");
    // Far east of Greenwich, where the local morning is still the day before in UTC.
    const auckland = sunTimes("2026-01-01", -36.85, 174.76);
    near(auckland.rise, "2025-12-31T17:05Z");
  });
  it("knows midnight sun from polar night", () => {
    expect(sunTimes("2026-06-21", 78, 15)).toEqual({ rise: null, set: null, alwaysUp: true });
    expect(sunTimes("2026-12-21", 78, 15)).toEqual({ rise: null, set: null, alwaysUp: false });
  });
});

describe("FallbackWeatherProvider", () => {
  const failing = (error: Error) => ({ getForecast: () => Promise.reject(error) }) as unknown as WeatherProvider;

  it("uses the backup when the main source refuses", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const provider = new FallbackWeatherProvider(failing(new WeatherProviderError("HTTP 429")), backup().provider);
    expect((await provider.getForecast(capeTown)).source.name).toBe("MET Norway");
  });
  it("doesn't hide bugs", async () => {
    const { fetchFn, provider } = backup();
    await expect(new FallbackWeatherProvider(failing(new TypeError("bug")), provider).getForecast(capeTown)).rejects.toThrow("bug");
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
