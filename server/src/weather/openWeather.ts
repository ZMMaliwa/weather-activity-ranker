import { getJson } from "./http.ts";
import type { Condition, CurrentConditions, CurrentConditionsProvider, Location } from "./types.ts";

const CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather";

interface CurrentResponse {
  weather: { id: number; icon: string }[];
  main: { temp: number; feels_like: number; humidity: number };
  wind: { speed: number };
}

/**
 * Live conditions from OpenWeather's free "current weather" endpoint. Its free
 * tier has no 7-day daily forecast or wave data, so Open-Meteo still does the
 * forecasting and ranking. This only fills in the "right now" reading.
 */
export class OpenWeatherProvider implements CurrentConditionsProvider {
  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async getCurrent({ latitude, longitude }: Location): Promise<CurrentConditions> {
    const data = await getJson<CurrentResponse>(this.fetchFn, CURRENT_URL, {
      lat: String(latitude),
      lon: String(longitude),
      units: "metric",
      appid: this.apiKey,
    });
    const weather = data.weather[0];
    return {
      temperatureC: data.main.temp,
      feelsLikeC: data.main.feels_like,
      humidity: data.main.humidity,
      // Metric units give wind in metres per second.
      windKmh: data.wind.speed * 3.6,
      condition: weather ? conditionFromOpenWeather(weather.id) : "CLEAR",
      // Icons end in "d" or "n", which is simpler than comparing sunrise times.
      isDay: !weather?.icon.endsWith("n"),
      source: "OpenWeather",
    };
  }
}

/** Condition ids: https://openweathermap.org/weather-conditions */
export function conditionFromOpenWeather(id: number): Condition {
  if (id >= 200 && id < 300) return "THUNDERSTORM";
  if (id >= 300 && id < 400) return "DRIZZLE";
  if (id >= 500 && id < 600) return "RAIN";
  if (id >= 600 && id < 700) return "SNOW";
  if (id >= 700 && id < 800) return "FOG";
  if (id === 800) return "CLEAR";
  if (id <= 802) return "PARTLY_CLOUDY";
  return "CLOUDY";
}
