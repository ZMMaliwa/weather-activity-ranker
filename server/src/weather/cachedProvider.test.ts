import { expect, it } from "vitest";
import { CachedWeatherProvider } from "./cachedProvider.ts";
import type { Location, WeatherProvider } from "./types.ts";

const london: Location = {
  id: "2643743", name: "London", region: "England", country: "United Kingdom", countryCode: "GB", latitude: 51.5, longitude: -0.12,
  timezone: "Europe/London",
};

it("keeps name and id lookups apart, so a name like \"id:123\" can't hide a place", async () => {
  const inner: WeatherProvider = {
    findLocation: async () => null,
    findLocationById: async (id) => (id === london.id ? london : null),
    searchLocations: async () => [],
    getForecast: async () => {
      throw new Error("not used");
    },
  };
  const cached = new CachedWeatherProvider(inner);
  expect(await cached.findLocation(`id:${london.id}`)).toBeNull();
  expect(await cached.findLocationById(london.id!)).toEqual(london);
});
