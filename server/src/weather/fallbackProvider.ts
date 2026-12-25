import type { CurrentConditionsProvider, Location } from "./types.ts";

/**
 * Tries the primary source and quietly uses the fallback if it fails. The page
 * still shows current conditions if OpenWeather is down, rate limited or the
 * key hasn't been activated yet.
 */
export class FallbackCurrentProvider implements CurrentConditionsProvider {
  constructor(
    private readonly primary: CurrentConditionsProvider,
    private readonly fallback: CurrentConditionsProvider,
  ) {}

  async getCurrent(location: Location) {
    try {
      return await this.primary.getCurrent(location);
    } catch (error) {
      console.warn("Primary current conditions failed, using fallback:", error);
      return this.fallback.getCurrent(location);
    }
  }
}
