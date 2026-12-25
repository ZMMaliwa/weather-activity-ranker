/** Domain types. Nothing here should know about Open-Meteo's response format. */

export interface Location {
  name: string;
  region: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}

export interface Waves {
  heightM: number;
  periodS: number;
}

export interface DayWeather {
  /** ISO date in the location's own timezone. */
  date: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  snowfallCm: number;
  snowDepthCm: number;
  windMaxKmh: number;
  sunshineHours: number;
  /** null when there is no wave data, e.g. inland. */
  waves: Waves | null;
}

export interface WeatherProvider {
  findLocation(name: string): Promise<Location | null>;
  getForecast(location: Location): Promise<DayWeather[]>;
}

/** The upstream weather service failed or sent something we can't use. */
export class WeatherProviderError extends Error {
  override name = "WeatherProviderError";
}
