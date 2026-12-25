import {
  WeatherProviderError,
  type DayWeather,
  type Location,
  type Waves,
  type WeatherProvider,
} from "./types.ts";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";
const FORECAST_DAYS = "7";
const TIMEOUT_MS = 8_000;

type Series = (number | null)[];

interface GeocodingResponse {
  results?: {
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
  }[];
}

interface ForecastResponse {
  daily: {
    time: string[];
    temperature_2m_max: Series;
    temperature_2m_min: Series;
    precipitation_sum: Series;
    snowfall_sum: Series;
    wind_speed_10m_max: Series;
    sunshine_duration: Series;
  };
  hourly: { time: string[]; snow_depth: Series };
}

interface MarineResponse {
  daily: { time: string[]; wave_height_max: Series; wave_period_max: Series };
}

export class OpenMeteoProvider implements WeatherProvider {
  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async findLocation(name: string): Promise<Location | null> {
    const data = await this.get<GeocodingResponse>(GEOCODING_URL, { name, count: "1" });
    const match = data.results?.[0];
    if (!match) return null;
    return {
      name: match.name,
      region: match.admin1 ?? null,
      country: match.country ?? null,
      latitude: match.latitude,
      longitude: match.longitude,
    };
  }

  async getForecast(location: Location): Promise<DayWeather[]> {
    const common = {
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      timezone: "auto",
      forecast_days: FORECAST_DAYS,
    };

    const [forecast, waves] = await Promise.all([
      this.get<ForecastResponse>(FORECAST_URL, {
        ...common,
        daily:
          "temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max,sunshine_duration",
        hourly: "snow_depth",
      }),
      this.getWaves(common),
    ]);

    const { daily } = forecast;
    if (!daily?.time?.length) throw new WeatherProviderError("Forecast response had no days");
    const snowDepth = maxSnowDepthByDate(forecast);

    return daily.time.map((date, i) => ({
      date,
      tempMaxC: required(daily.temperature_2m_max, i, "temperature_2m_max"),
      tempMinC: required(daily.temperature_2m_min, i, "temperature_2m_min"),
      precipitationMm: daily.precipitation_sum[i] ?? 0,
      snowfallCm: daily.snowfall_sum[i] ?? 0,
      snowDepthCm: (snowDepth.get(date) ?? 0) * 100,
      windMaxKmh: daily.wind_speed_10m_max[i] ?? 0,
      sunshineHours: (daily.sunshine_duration[i] ?? 0) / 3600,
      waves: waves.get(date) ?? null,
    }));
  }

  /** Waves only affect surfing, so a marine failure must not sink the whole ranking. */
  private async getWaves(params: Record<string, string>): Promise<Map<string, Waves>> {
    const byDate = new Map<string, Waves>();
    try {
      const { daily } = await this.get<MarineResponse>(MARINE_URL, {
        ...params,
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

  private async get<T>(baseUrl: string, params: Record<string, string>): Promise<T> {
    const url = `${baseUrl}?${new URLSearchParams(params)}`;
    try {
      const response = await this.fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (cause) {
      throw new WeatherProviderError(`Request to ${baseUrl} failed`, { cause });
    }
  }
}

function required(series: Series, index: number, field: string): number {
  const value = series[index];
  if (value == null) throw new WeatherProviderError(`Forecast is missing ${field}`);
  return value;
}

/** Snow depth is hourly and in metres. Keep the deepest reading for each day. */
function maxSnowDepthByDate({ hourly }: ForecastResponse): Map<string, number> {
  const byDate = new Map<string, number>();
  hourly?.time.forEach((time, i) => {
    const date = time.slice(0, 10);
    byDate.set(date, Math.max(byDate.get(date) ?? 0, hourly.snow_depth[i] ?? 0));
  });
  return byDate;
}
