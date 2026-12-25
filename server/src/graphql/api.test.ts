import { ApolloServer } from "@apollo/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RankingService } from "../ranking/rankingService.ts";
import { scorers } from "../scoring/index.ts";
import { OpenMeteoProvider } from "../weather/openMeteo.ts";
import { createResolvers } from "./resolvers.ts";
import { typeDefs } from "./schema.ts";

// Runs the whole server stack with only the network replaced.
const dates = Array.from({ length: 7 }, (_, i) => `2026-01-0${i + 1}`);
const each = <T>(value: T) => dates.map(() => value);

const geocoding = {
  results: [{ name: "Durban", admin1: "KwaZulu-Natal", country: "South Africa", latitude: -29.86, longitude: 31.03 }],
};
const forecast = {
  daily: {
    time: dates,
    temperature_2m_max: each(26),
    temperature_2m_min: each(20),
    precipitation_sum: each(0),
    snowfall_sum: each(0),
    wind_speed_10m_max: each(15),
    sunshine_duration: each(36_000),
  },
  hourly: { time: dates.map((d) => `${d}T00:00`), snow_depth: each(0) },
};
const marine = { daily: { time: dates, wave_height_max: each(1.5), wave_period_max: each(8) } };

function run(city: string, responses: { geocoding?: unknown; forecast?: unknown; marine?: unknown }) {
  const fakeFetch = (async (url: string) => {
    const host = new URL(url).hostname;
    const body = host.startsWith("geocoding")
      ? responses.geocoding
      : host.startsWith("marine")
        ? responses.marine
        : responses.forecast;
    return body ? Response.json(body) : new Response("error", { status: 500 });
  }) as typeof fetch;
  const service = new RankingService(new OpenMeteoProvider(fakeFetch), scorers);
  const server = new ApolloServer({ typeDefs, resolvers: createResolvers(service) });
  return server
    .executeOperation({
      query: `query ($city: String!) {
        cityRanking(city: $city) { location { name region } activities { activity averageScore days { date score } } }
      }`,
      variables: { city },
    })
    .then((r) => {
      if (r.body.kind !== "single") throw new Error("unexpected response");
      return JSON.parse(JSON.stringify(r.body.singleResult));
    });
}

const averages = (result: any) =>
  Object.fromEntries(result.data.cityRanking.activities.map((a: any) => [a.activity, a.averageScore]));

describe("cityRanking", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("ranks all four activities over seven days", async () => {
    const result = await run("durban", { geocoding, forecast, marine });
    expect(result.errors).toBeUndefined();
    expect(result.data.cityRanking.location).toEqual({ name: "Durban", region: "KwaZulu-Natal" });
    expect(averages(result)).toEqual({ OUTDOOR_SIGHTSEEING: 100, SURFING: 80, INDOOR_SIGHTSEEING: 50, SKIING: 0 });
    expect(result.data.cityRanking.activities[0].activity).toBe("OUTDOOR_SIGHTSEEING");
    expect(result.data.cityRanking.activities[0].days).toHaveLength(7);
  });

  it("converts snow depth from metres and takes the day's maximum", async () => {
    const snowy = {
      daily: { ...forecast.daily, temperature_2m_max: each(-2) },
      hourly: {
        time: dates.flatMap((d) => [`${d}T00:00`, `${d}T12:00`]),
        snow_depth: dates.flatMap(() => [0.1, 0.5]),
      },
    };
    expect(averages(await run("x", { geocoding, forecast: snowy, marine })).SKIING).toBe(80);
  });

  it.each([
    ["wave values are empty (inland)", { daily: { time: dates, wave_height_max: each(null), wave_period_max: each(null) } }],
    ["the marine API fails", undefined],
  ])("still ranks the rest when %s", async (_name, marineResponse) => {
    const result = averages(await run("x", { geocoding, forecast, marine: marineResponse }));
    expect(result.SURFING).toBeNull();
    expect(result.OUTDOOR_SIGHTSEEING).toBe(100);
  });

  it("returns null for an unknown place", async () => {
    const result = await run("zzzz", { geocoding: { generationtime_ms: 1 } });
    expect(result).toEqual({ data: { cityRanking: null } });
  });

  it("rejects a blank city", async () => {
    expect((await run("  ", {})).errors[0].extensions.code).toBe("BAD_USER_INPUT");
  });

  it("reports an upstream failure without leaking details", async () => {
    const [error] = (await run("durban", { geocoding })).errors;
    expect(error.extensions.code).toBe("WEATHER_UNAVAILABLE");
    expect(error.message).not.toContain("open-meteo");
  });
});
