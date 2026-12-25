import { TtlCache } from "../lib/ttlCache.ts";
import type { Forecast, Location, WeatherProvider } from "./types.ts";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const coordinates = (location: Location) => `${location.latitude},${location.longitude}`;

/** Adds caching to any provider, so neither the provider nor its callers deal with it. */
export class CachedWeatherProvider implements WeatherProvider {
  private readonly locations = new TtlCache<Location | null>(24 * HOUR);
  private readonly searches = new TtlCache<Location[]>(24 * HOUR);
  // Short enough that the client's 10-minute reload gets new data, and that
  // "today" moves on soon after the place's midnight.
  private readonly forecasts = new TtlCache<Forecast>(10 * MINUTE);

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
