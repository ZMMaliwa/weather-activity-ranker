import { rankActivities, type RankedActivity } from "../ranking/rankActivities.ts";
import type { ActivityScorer } from "../scoring/types.ts";
import type {
  CurrentConditions,
  CurrentConditionsProvider,
  Forecast,
  Location,
  WeatherProvider,
} from "../weather/types.ts";

/**
 * The one place the GraphQL layer talks to. Each method is independent, so a
 * query only triggers the upstream calls for the fields it actually asks for.
 * The providers are cached, so asking for both the forecast and the ranking
 * still costs one Open-Meteo call.
 */
export class PlaceService {
  constructor(
    private readonly weather: WeatherProvider,
    private readonly currentConditions: CurrentConditionsProvider,
    private readonly scorers: ActivityScorer[],
  ) {}

  /** Returns null when no place matches the name. */
  findPlace(name: string): Promise<Location | null> {
    return this.weather.findLocation(name);
  }

  forecast(location: Location): Promise<Forecast> {
    return this.weather.getForecast(location);
  }

  current(location: Location): Promise<CurrentConditions> {
    return this.currentConditions.getCurrent(location);
  }

  async rankActivities(location: Location): Promise<RankedActivity[]> {
    const { days } = await this.forecast(location);
    return rankActivities(days, this.scorers);
  }
}
