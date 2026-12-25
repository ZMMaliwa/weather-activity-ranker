import { getJson } from "./http.ts";
import {
  WeatherProviderError,
  type Condition,
  type DayWeather,
  type Forecast,
  type HourWeather,
  type Location,
  type Waves,
  type WeatherProvider,
} from "./types.ts";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const GEOCODING_BY_ID_URL = "https://geocoding-api.open-meteo.com/v1/get";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";
const FORECAST_DAYS = "7";
const HOURS_AHEAD = 24;

type Series = (number | null)[];

interface GeocodingResult {
  id?: number;
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

interface GeocodingResponse {
  results?: GeocodingResult[];
}

interface ForecastResponse {
  utc_offset_seconds: number;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number | null;
    wind_gusts_10m: number | null;
    dew_point_2m: number | null;
    pressure_msl: number | null;
    visibility: number | null;
    uv_index: number | null;
    is_day: number;
  };
  daily: {
    time: string[];
    weather_code: Series;
    temperature_2m_max: Series;
    temperature_2m_min: Series;
    precipitation_sum: Series;
    precipitation_probability_max: Series;
    snowfall_sum: Series;
    wind_speed_10m_max: Series;
    sunshine_duration: Series;
    uv_index_max: Series;
    sunrise: (string | null)[];
    sunset: (string | null)[];
  };
  hourly: {
    time: string[];
    temperature_2m: Series;
    weather_code: Series;
    precipitation_probability: Series;
    uv_index: Series;
    is_day: Series;
    snow_depth: Series;
  };
}

interface MarineResponse {
  daily: { time: string[]; wave_height_max: Series; wave_period_max: Series };
}

export class OpenMeteoProvider implements WeatherProvider {
  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async findLocation(name: string): Promise<Location | null> {
    return (await this.searchLocations(name, 1))[0] ?? null;
  }

  async searchLocations(query: string, limit: number): Promise<Location[]> {
    const data = await getJson<GeocodingResponse>(this.fetchFn, GEOCODING_URL, {
      name: query,
      count: String(limit),
    });
    return (data.results ?? []).map(toLocation);
  }

  async findLocationById(id: string): Promise<Location | null> {
    try {
      return toLocation(await getJson<GeocodingResult>(this.fetchFn, GEOCODING_BY_ID_URL, { id }));
    } catch (error) {
      // An unknown id comes back as a 4xx, which means "not found" rather than an outage.
      if (error instanceof WeatherProviderError && /HTTP 4\d\d/.test(error.message)) return null;
      throw error;
    }
  }

  async getForecast(location: Location): Promise<Forecast> {
    const common = commonParams(location);

    const [forecast, waves] = await Promise.all([
      getJson<ForecastResponse>(this.fetchFn, FORECAST_URL, {
        ...common,
        current:
          "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m," +
          "wind_direction_10m,wind_gusts_10m,dew_point_2m,pressure_msl,visibility,uv_index,is_day",
        daily: [
          "weather_code",
          "temperature_2m_max",
          "temperature_2m_min",
          "precipitation_sum",
          "precipitation_probability_max",
          "snowfall_sum",
          "wind_speed_10m_max",
          "sunshine_duration",
          "uv_index_max",
          "sunrise",
          "sunset",
        ].join(","),
        hourly: "temperature_2m,weather_code,precipitation_probability,uv_index,is_day,snow_depth",
      }),
      this.getWaves(location),
    ]);

    if (!forecast.daily?.time?.length || !forecast.current) {
      throw new WeatherProviderError("Forecast response was incomplete");
    }
    const { current } = forecast;

    return {
      source: { name: "Open-Meteo.com", url: "https://open-meteo.com/" },
      utcOffsetSeconds: forecast.utc_offset_seconds ?? 0,
      current: {
        temperatureC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windKmh: current.wind_speed_10m,
        windDirectionDeg: current.wind_direction_10m ?? null,
        windGustKmh: current.wind_gusts_10m ?? null,
        dewPointC: current.dew_point_2m ?? null,
        pressureHpa: current.pressure_msl ?? null,
        visibilityKm: current.visibility == null ? null : current.visibility / 1000,
        uvIndex: current.uv_index ?? null,
        condition: conditionFromWmo(current.weather_code),
        isDay: current.is_day === 1,
      },
      hours: toHours(forecast, current.time),
      days: toDays(forecast, waves),
    };
  }

  /** Waves only affect surfing, so a marine failure must not sink the whole forecast. */
  async getWaves(location: Location): Promise<Map<string, Waves>> {
    const byDate = new Map<string, Waves>();
    try {
      const { daily } = await getJson<MarineResponse>(this.fetchFn, MARINE_URL, {
        ...commonParams(location),
        daily: "wave_height_max,wave_period_max",
      });
      daily.time.forEach((date, i) => {
        const heightM = daily.wave_height_max[i];
        const periodS = daily.wave_period_max[i];
        if (heightM != null && periodS != null) byDate.set(date, { heightM, periodS });
      });
    } catch (error) {
      console.warn("Marine data unavailable:", error);
    }
    return byDate;
  }
}

function commonParams(location: Location) {
  return {
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: "auto",
    forecast_days: FORECAST_DAYS,
  };
}

function toLocation(result: GeocodingResult): Location {
  return {
    id: result.id == null ? null : String(result.id),
    name: result.name,
    region: result.admin1 ?? null,
    country: result.country ?? null,
    countryCode: result.country_code ?? null,
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone ?? null,
  };
}

function toDays({ daily, hourly }: ForecastResponse, waves: Map<string, Waves>): DayWeather[] {
  const snowDepth = maxSnowDepthByDate(hourly);
  return daily.time.map((date, i) => ({
    date,
    condition: conditionFromWmo(daily.weather_code[i] ?? 0),
    tempMaxC: required(daily.temperature_2m_max, i, "temperature_2m_max"),
    tempMinC: required(daily.temperature_2m_min, i, "temperature_2m_min"),
    precipitationMm: daily.precipitation_sum[i] ?? 0,
    precipitationChance: daily.precipitation_probability_max[i] ?? null,
    snowfallCm: daily.snowfall_sum[i] ?? 0,
    snowDepthCm: (snowDepth.get(date) ?? 0) * 100,
    windMaxKmh: daily.wind_speed_10m_max[i] ?? 0,
    sunshineHours: (daily.sunshine_duration[i] ?? 0) / 3600,
    uvIndexMax: daily.uv_index_max[i] ?? null,
    sunrise: daily.sunrise[i] ?? null,
    sunset: daily.sunset[i] ?? null,
    waves: waves.get(date) ?? null,
  }));
}

/**
 * Hourly data starts at midnight, so skip to the current hour. Times are local
 * and the same length, so comparing the "YYYY-MM-DDTHH" prefix as text is enough.
 */
function toHours({ hourly }: ForecastResponse, now: string): HourWeather[] {
  const currentHour = now.slice(0, 13);
  const hours: HourWeather[] = [];
  hourly.time.forEach((time, i) => {
    const temperatureC = hourly.temperature_2m[i];
    if (time.slice(0, 13) < currentHour || temperatureC == null) return;
    hours.push({
      time,
      temperatureC,
      condition: conditionFromWmo(hourly.weather_code[i] ?? 0),
      precipitationChance: hourly.precipitation_probability[i] ?? null,
      uvIndex: hourly.uv_index?.[i] ?? null,
      isDay: hourly.is_day[i] === 1,
    });
  });
  return hours.slice(0, HOURS_AHEAD);
}

function required(series: Series, index: number, field: string): number {
  const value = series[index];
  if (value == null) throw new WeatherProviderError(`Forecast is missing ${field}`);
  return value;
}

/** Snow depth is hourly and in metres. Keep the deepest reading for each day. */
function maxSnowDepthByDate(hourly: ForecastResponse["hourly"]): Map<string, number> {
  const byDate = new Map<string, number>();
  hourly?.time.forEach((time, i) => {
    const date = time.slice(0, 10);
    byDate.set(date, Math.max(byDate.get(date) ?? 0, hourly.snow_depth[i] ?? 0));
  });
  return byDate;
}

/** WMO weather interpretation codes: https://open-meteo.com/en/docs#weather_variable_documentation */
export function conditionFromWmo(code: number): Condition {
  if (code === 0) return "CLEAR";
  if (code <= 2) return "PARTLY_CLOUDY";
  if (code === 3) return "CLOUDY";
  if (code === 45 || code === 48) return "FOG";
  if (code >= 51 && code <= 57) return "DRIZZLE";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "SNOW";
  if (code >= 95) return "THUNDERSTORM";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "RAIN";
  return "CLOUDY";
}
