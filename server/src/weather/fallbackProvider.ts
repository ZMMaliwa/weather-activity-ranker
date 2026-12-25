import { WeatherProviderError, type Forecast, type Location, type WeatherProvider } from "./types.ts";

/** Uses the main provider for everything, and a second source for forecasts the main one fails to give. */
export class FallbackWeatherProvider implements WeatherProvider {
  constructor(
    private readonly main: WeatherProvider,
    private readonly backup: Pick<WeatherProvider, "getForecast">,
  ) {}

  findLocation(name: string) {
    return this.main.findLocation(name);
  }

  searchLocations(query: string, limit: number) {
    return this.main.searchLocations(query, limit);
  }

  findLocationById(id: string) {
    return this.main.findLocationById(id);
  }

  async getForecast(location: Location): Promise<Forecast> {
    try {
      return await this.main.getForecast(location);
    } catch (error) {
      if (!(error instanceof WeatherProviderError)) throw error;
      console.warn(`Using the backup forecast: ${error.message}`);
      return this.backup.getForecast(location);
    }
  }
}
