import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceService } from "../place/placeService.ts";
import { scorers } from "../scoring/index.ts";
import { CachedWeatherProvider } from "../weather/cachedProvider.ts";
import { OpenMeteoProvider } from "../weather/openMeteo.ts";
import { MAX_ROOT_FIELDS } from "./limits.ts";
import { createApolloServer } from "./server.ts";

// Runs the whole server stack with only the network replaced.
const dates = Array.from({ length: 7 }, (_, i) => `2026-01-0${i + 1}`);
const each = <T>(value: T) => dates.map(() => value);
const hours = (date: string) => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, "0")}:00`);
const allHours = dates.flatMap(hours);
const everyHour = <T>(value: T) => allHours.map(() => value);

const geocoding = {
  results: [{ name: "Durban", admin1: "KwaZulu-Natal", country: "South Africa", latitude: -29.86, longitude: 31.03 }],
};
const forecast = {
  utc_offset_seconds: 7200,
  current: {
    time: "2026-01-01T10:15",
    temperature_2m: 24.5,
    apparent_temperature: 26,
    relative_humidity_2m: 70,
    weather_code: 2,
    wind_speed_10m: 12,
    wind_direction_10m: 90,
    wind_gusts_10m: 25,
    dew_point_2m: 18,
    pressure_msl: 1013,
    visibility: 24000,
    uv_index: 5,
    is_day: 1,
  },
  daily: {
    time: dates,
    weather_code: each(0),
    temperature_2m_max: each(26),
    temperature_2m_min: each(20),
    precipitation_sum: each(0),
    precipitation_probability_max: each(10),
    snowfall_sum: each(0),
    wind_speed_10m_max: each(15),
    sunshine_duration: each(36_000),
    uv_index_max: each(9),
    sunrise: dates.map((d) => `${d}T05:00`),
    sunset: dates.map((d) => `${d}T19:00`),
  },
  hourly: {
    time: allHours,
    temperature_2m: everyHour(22),
    weather_code: everyHour(61),
    precipitation_probability: everyHour(40),
    uv_index: everyHour(3),
    is_day: everyHour(1),
    snow_depth: everyHour(0),
  },
};
const marine = { daily: { time: dates, wave_height_max: each(1.5), wave_period_max: each(8) } };

const PLACE_QUERY = `query ($name: String!) {
  place(name: $name) {
    location { name region }
    utcOffsetSeconds
    current { temperatureC condition isDay windDirectionDeg dewPointC visibilityKm }
    hourly { time condition precipitationChance uvIndex }
    daily { date condition tempMaxC sunrise }
    activities { activity averageScore days { date score } }
  }
}`;

function run(
  name: string,
  responses: { geocoding?: unknown; geocodingById?: unknown; forecast?: unknown; marine?: unknown },
  query = PLACE_QUERY,
  variables: Record<string, unknown> = { name },
) {
  const calls: string[] = [];
  const fakeFetch = (async (url: string) => {
    const { hostname: host, pathname } = new URL(url);
    calls.push(host);
    const body = host.startsWith("geocoding")
      ? pathname.endsWith("/get")
        ? responses.geocodingById
        : responses.geocoding
      : host.startsWith("marine")
        ? responses.marine
        : responses.forecast;
    return body ? Response.json(body) : new Response("error", { status: 500 });
  }) as typeof fetch;
  // Wired the same way as index.ts, so the cache is part of what's tested.
  const weather = new CachedWeatherProvider(new OpenMeteoProvider(fakeFetch));
  const service = new PlaceService(weather, scorers);
  const server = createApolloServer(service);
  return server.executeOperation({ query, variables }).then((r) => {
    if (r.body.kind !== "single") throw new Error("unexpected response");
    return { result: JSON.parse(JSON.stringify(r.body.singleResult)), calls };
  });
}

const averages = (result: any) =>
  Object.fromEntries(result.data.place.activities.map((a: any) => [a.activity, a.averageScore]));

describe("place", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("ranks all four activities over seven days", async () => {
    const { result } = await run("durban", { geocoding, forecast, marine });
    expect(result.errors).toBeUndefined();
    expect(result.data.place.location).toEqual({ name: "Durban", region: "KwaZulu-Natal" });
    expect(averages(result)).toEqual({ OUTDOOR_SIGHTSEEING: 100, SURFING: 80, INDOOR_SIGHTSEEING: 50, SKIING: 0 });
    expect(result.data.place.activities[0].activity).toBe("OUTDOOR_SIGHTSEEING");
    expect(result.data.place.activities[0].days).toHaveLength(7);
  });

  it("maps current, hourly and daily weather into our own types", async () => {
    const { result } = await run("durban", { geocoding, forecast, marine });
    const { current, hourly, daily, utcOffsetSeconds } = result.data.place;
    expect(utcOffsetSeconds).toBe(7200);
    expect(current).toEqual({
      temperatureC: 24.5,
      condition: "PARTLY_CLOUDY",
      isDay: true,
      windDirectionDeg: 90,
      dewPointC: 18,
      visibilityKm: 24,
    });
    expect(daily).toHaveLength(7);
    expect(daily[0]).toEqual({ date: "2026-01-01", condition: "CLEAR", tempMaxC: 26, sunrise: "2026-01-01T05:00" });
    // Starts at the current hour, not midnight, and covers a full day.
    expect(hourly).toHaveLength(24);
    expect(hourly[0]).toEqual({ time: "2026-01-01T10:00", condition: "RAIN", precipitationChance: 40, uvIndex: 3 });
  });

  it("fetches the forecast once however many fields need it", async () => {
    const { calls } = await run("durban", { geocoding, forecast, marine });
    expect(calls.filter((host) => host === "api.open-meteo.com")).toHaveLength(1);
  });

  it("only calls the forecast API when a field needs it", async () => {
    const { calls } = await run("durban", { geocoding }, `{ place(name: "durban") { location { name } } }`);
    expect(calls).toEqual(["geocoding-api.open-meteo.com"]);
  });

  it("converts snow depth from metres and takes the day's maximum", async () => {
    const snowy = {
      ...forecast,
      daily: { ...forecast.daily, temperature_2m_max: each(-2) },
      hourly: { ...forecast.hourly, snow_depth: allHours.map((t) => (t.endsWith("12:00") ? 0.5 : 0.1)) },
    };
    expect(averages((await run("x", { geocoding, forecast: snowy, marine })).result).SKIING).toBe(80);
  });

  it.each([
    ["wave values are empty (inland)", { daily: { time: dates, wave_height_max: each(null), wave_period_max: each(null) } }],
    ["the marine API fails", undefined],
  ])("still ranks the rest when %s", async (_name, marineResponse) => {
    const result = averages((await run("x", { geocoding, forecast, marine: marineResponse })).result);
    expect(result.SURFING).toBeNull();
    expect(result.OUTDOOR_SIGHTSEEING).toBe(100);
  });

  it("returns null for an unknown place", async () => {
    const { result } = await run("zzzz", { geocoding: { generationtime_ms: 1 } });
    expect(result).toEqual({ data: { place: null } });
  });

  it("loads an exact place by id", async () => {
    const ontario = { id: 6058560, name: "London", admin1: "Ontario", country: "Canada", country_code: "CA", latitude: 42.98, longitude: -81.23 };
    const { result } = await run("", { geocodingById: ontario }, `query ($id: ID) { place(id: $id) { location { id name region countryCode } } }`, { id: "6058560" });
    expect(result.data.place.location).toEqual({ id: "6058560", name: "London", region: "Ontario", countryCode: "CA" });
  });

  it("treats an unknown id as not found", async () => {
    const { result } = await run("", {}, `query ($id: ID) { place(id: $id) { location { name } } }`, { id: "999" });
    // The fake returns HTTP 500 here, which is an outage rather than "not found".
    expect(result.errors[0].extensions.code).toBe("WEATHER_UNAVAILABLE");
  });

  it("refuses a name and an id together", async () => {
    const { result } = await run("x", {}, `{ place(name: "x", id: "1") { location { name } } }`);
    expect(result.errors[0].extensions.code).toBe("BAD_USER_INPUT");
  });

  it("suggests places for a partial name", async () => {
    const geocodingMany = {
      results: [
        { id: 1, name: "London", admin1: "England", country: "United Kingdom", country_code: "GB", latitude: 51.5, longitude: -0.1 },
        { id: 2, name: "London", admin1: "Ontario", country: "Canada", country_code: "CA", latitude: 43, longitude: -81.2 },
      ],
    };
    const query = `query ($q: String!) { searchPlaces(query: $q, limit: 50) { id name region countryCode } }`;
    const { result } = await run("", { geocoding: geocodingMany }, query, { q: "lond" });
    expect(result.data.searchPlaces).toEqual([
      { id: "1", name: "London", region: "England", countryCode: "GB" },
      { id: "2", name: "London", region: "Ontario", countryCode: "CA" },
    ]);
  });

  it("skips the upstream call for a one-letter search", async () => {
    const { result, calls } = await run("", {}, `{ searchPlaces(query: " l ") { name } }`);
    expect(result.data.searchPlaces).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("rejects a blank name", async () => {
    expect((await run("  ", {})).result.errors[0].extensions.code).toBe("BAD_USER_INPUT");
  });

  it("reports an upstream failure without leaking details", async () => {
    const [error] = (await run("durban", { geocoding })).result.errors;
    expect(error.extensions.code).toBe("WEATHER_UNAVAILABLE");
    expect(error.message).not.toContain("open-meteo");
  });

  it("reports and logs a forecast failure once, not once per field", async () => {
    const { result } = await run("durban", { geocoding, marine });
    expect(result.errors).toHaveLength(1);
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});

describe("limits", () => {
  const aliases = (n: number) =>
    `{ ${Array.from({ length: n }, (_, i) => `p${i}: place(name: "durban") { location { name } }`).join(" ")} }`;

  it(`refuses more than ${MAX_ROOT_FIELDS} places in one request, before calling anything`, async () => {
    const { result, calls } = await run("", { geocoding }, aliases(MAX_ROOT_FIELDS + 1), {});
    // Apollo reports every validation error under its own code, so check the message is ours.
    expect(result.errors[0].extensions.code).toBe("GRAPHQL_VALIDATION_FAILED");
    expect(result.errors[0].message).toBe(`Ask for at most ${MAX_ROOT_FIELDS} places or searches in one request.`);
    expect(calls).toHaveLength(0);
  });

  it("counts fields hidden in fragments", async () => {
    const query = `query { ...A ... on Query { b: searchPlaces(query: "dur") { name } } }
      fragment A on Query { a: searchPlaces(query: "dur") { name } c: searchPlaces(query: "dur") { name } }`;
    const { result, calls } = await run("", { geocoding }, query, {});
    // Apollo reports every validation error under its own code, so check the message is ours.
    expect(result.errors[0].extensions.code).toBe("GRAPHQL_VALIDATION_FAILED");
    expect(result.errors[0].message).toBe(`Ask for at most ${MAX_ROOT_FIELDS} places or searches in one request.`);
    expect(calls).toHaveLength(0);
  });

  it(`allows ${MAX_ROOT_FIELDS}`, async () => {
    const { result } = await run("", { geocoding, forecast, marine }, aliases(MAX_ROOT_FIELDS), {});
    expect(result.errors).toBeUndefined();
  });
});
