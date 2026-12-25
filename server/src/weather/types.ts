/** Domain types. Nothing here should know about any provider's response format. */

export interface Location {
  /** The geocoder's id, for loading exactly this place again. Null if the provider has none. */
  id: string | null;
  name: string;
  region: string | null;
  country: string | null;
  /** ISO 3166-1 alpha-2, e.g. "ZA". */
  countryCode: string | null;
  latitude: number;
  longitude: number;
  /** IANA name, e.g. "Africa/Johannesburg". */
  timezone: string | null;
}

/**
 * A small, provider-neutral set of conditions. Each provider maps its own codes
 * onto these, so the client never has to know where the data came from.
 */
export type Condition =
  | "CLEAR"
  | "PARTLY_CLOUDY"
  | "CLOUDY"
  | "FOG"
  | "DRIZZLE"
  | "RAIN"
  | "SNOW"
  | "THUNDERSTORM";

export interface Waves {
  heightM: number;
  periodS: number;
}

export interface DayWeather {
  /** ISO date in the location's own timezone. */
  date: string;
  condition: Condition;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  /** 0-100, null when the provider doesn't say. */
  precipitationChance: number | null;
  snowfallCm: number;
  /** null when the provider doesn't say. */
  snowDepthCm: number | null;
  windMaxKmh: number;
  sunshineHours: number;
  uvIndexMax: number | null;
  /** Local time, e.g. "2026-01-01T05:33". */
  sunrise: string | null;
  sunset: string | null;
  /** null when there is no wave data, e.g. inland. */
  waves: Waves | null;
}

export interface HourWeather {
  /** Local time, e.g. "2026-01-01T14:00". */
  time: string;
  temperatureC: number;
  condition: Condition;
  precipitationChance: number | null;
  uvIndex: number | null;
  isDay: boolean;
}

export interface CurrentConditions {
  temperatureC: number;
  feelsLikeC: number;
  /** Relative humidity, 0-100. */
  humidity: number;
  windKmh: number;
  /** Where the wind blows from, 0-360 with 0 as north. The fields below are null when Open-Meteo doesn't report them. */
  windDirectionDeg: number | null;
  windGustKmh: number | null;
  dewPointC: number | null;
  pressureHpa: number | null;
  visibilityKm: number | null;
  uvIndex: number | null;
  condition: Condition;
  isDay: boolean;
}

export interface Forecast {
  /** Who to credit for the data. */
  source: { name: string; url: string };
  /** The place's offset from UTC, so clients can work out its local time. */
  utcOffsetSeconds: number;
  current: CurrentConditions;
  /** The next 24 hours, starting with the current one. */
  hours: HourWeather[];
  /** Today plus the following six days. */
  days: DayWeather[];
}

export interface WeatherProvider {
  /** The best match for a name, or null. */
  findLocation(name: string): Promise<Location | null>;
  /** Several matches for a partial name, best first, for search suggestions. */
  searchLocations(query: string, limit: number): Promise<Location[]>;
  findLocationById(id: string): Promise<Location | null>;
  getForecast(location: Location): Promise<Forecast>;
}

/** An upstream weather service failed or sent something we can't use. */
export class WeatherProviderError extends Error {
  override name = "WeatherProviderError";
}
