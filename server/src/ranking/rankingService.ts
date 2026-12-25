import type { ActivityScorer } from "../scoring/types.ts";
import type { Location, WeatherProvider } from "../weather/types.ts";
import { rankActivities, type RankedActivity } from "./rankActivities.ts";

export interface CityRanking {
  location: Location;
  activities: RankedActivity[];
}

export class RankingService {
  constructor(
    private readonly weather: WeatherProvider,
    private readonly scorers: ActivityScorer[],
  ) {}

  /** Returns null when no place matches the name. */
  async rankCity(city: string): Promise<CityRanking | null> {
    const location = await this.weather.findLocation(city);
    if (!location) return null;
    const forecast = await this.weather.getForecast(location);
    return { location, activities: rankActivities(forecast, this.scorers) };
  }
}
