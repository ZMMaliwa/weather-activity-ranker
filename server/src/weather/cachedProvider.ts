import { TtlCache } from "../lib/ttlCache.ts";
import type { DayWeather, Location, WeatherProvider } from "./types.ts";

const HOUR = 60 * 60 * 1000;

/** Adds caching to any provider, so neither the provider nor its callers deal with it. */
export class CachedWeatherProvider implements WeatherProvider {
  private readonly locations = new TtlCache<Location | null>(24 * HOUR);
  private readonly forecasts = new TtlCache<DayWeather[]>(HOUR / 2);

  constructor(private readonly inner: WeatherProvider) {}

  findLocation(name: string) {
    return this.locations.getOrLoad(name.toLowerCase(), () => this.inner.findLocation(name));
  }

  getForecast(location: Location) {
    const key = `${location.latitude},${location.longitude}`;
    return this.forecasts.getOrLoad(key, () => this.inner.getForecast(location));
  }
}
