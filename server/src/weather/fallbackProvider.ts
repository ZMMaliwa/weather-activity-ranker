import type { CurrentConditions, CurrentConditionsProvider, Location } from "./types.ts";

/**
 * Prefers the primary source's reading, and fills anything it doesn't report
 * (OpenWeather's free tier has no dew point or UV, for example) from the
 * fallback. If the primary fails, the fallback's reading is used on its own, so
 * the page still works when OpenWeather is down, rate limited or the key isn't
 * active yet.
 */
export class FallbackCurrentProvider implements CurrentConditionsProvider {
  constructor(
    private readonly primary: CurrentConditionsProvider,
    private readonly fallback: CurrentConditionsProvider,
  ) {}

  async getCurrent(location: Location): Promise<CurrentConditions> {
    const [primary, fallback] = await Promise.allSettled([
      this.primary.getCurrent(location),
      this.fallback.getCurrent(location),
    ]);
    if (primary.status === "rejected") {
      console.warn("Primary current conditions failed, using fallback:", primary.reason);
      if (fallback.status === "rejected") throw fallback.reason;
      return fallback.value;
    }
    if (fallback.status === "rejected") return primary.value;
    return fillGaps(primary.value, fallback.value);
  }
}

function fillGaps(preferred: CurrentConditions, backup: CurrentConditions): CurrentConditions {
  const merged = { ...preferred };
  for (const key of Object.keys(backup) as (keyof CurrentConditions)[]) {
    if (merged[key] == null) (merged as Record<string, unknown>)[key] = backup[key];
  }
  return merged;
}
