import { TtlCache } from "../lib/ttlCache.ts";
import type { Forecast, Location, WeatherProvider } from "./types.ts";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const coordinates = (location: Location) => `${location.latitude},${location.longitude}`;

/** Adds caching to any provider, so neither the provider nor its callers deal with it. */
export class CachedWeatherProvider implements WeatherProvider {
  private readonly locations = new TtlCache<Location | null>(24 * HOUR);
  private readonly searches = new TtlCache<Location[]>(24 * HOUR);
  private readonly forecasts = new TtlCache<Forecast>(HOUR / 2);

  constructor(private readonly inner: WeatherProvider) {}

  findLocation(name: string) {
    // Prefixed so no name can ever share a key with an id lookup (a search for "id:123").
    return this.locations.getOrLoad(`name:${name.toLowerCase()}`, () => this.inner.findLocation(name));
  }

  searchLocations(query: string, limit: number) {
    const key = `${limit}:${query.toLowerCase()}`;
    return this.searches.getOrLoad(key, () => this.inner.searchLocations(query, limit));
  }

  findLocationById(id: string) {
    return this.locations.getOrLoad(`id:${id}`, () => this.inner.findLocationById(id));
  }

  getForecast(location: Location) {
    return this.forecasts.getOrLoad(coordinates(location), () => this.inner.getForecast(location));
  }
}
