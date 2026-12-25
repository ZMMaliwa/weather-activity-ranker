import { getJson } from "./http.ts";
import { sunTimes } from "./sun.ts";
import { WeatherProviderError, type Condition, type DayWeather, type Forecast, type Location, type Waves } from "./types.ts";

const URL_COMPLETE = "https://api.met.no/weatherapi/locationforecast/2.0/complete";
const HOUR_MS = 3_600_000;
const DAYS = 7;

interface Period {
  summary: { symbol_code: string };
  details?: { precipitation_amount?: number; air_temperature_max?: number; air_temperature_min?: number };
}

interface Step {
  /** UTC. Hourly for about two and a half days, then every six hours. */
  time: string;
  data: {
    instant: {
      details: {
        air_temperature: number;
        apparent_air_temperature?: number;
        relative_humidity: number;
        wind_speed: number;
        wind_from_direction?: number;
        wind_speed_of_gust?: number;
        dew_point_temperature?: number;
        air_pressure_at_sea_level?: number;
        cloud_area_fraction?: number;
        ultraviolet_index_clear_sky?: number;
      };
    };
    next_1_hours?: Period;
    next_6_hours?: Period;
  };
}

interface MetResponse {
  properties: { timeseries: Step[] };
}

/**
 * MET Norway's worldwide forecast, used when Open-Meteo turns us away. It has
 * no geocoding, and no snow depth, visibility or (outside the Nordics) chance
 * of rain, so those are null rather than guessed.
 */
export class MetNorwayForecasts {
  constructor(
    /** MET asks every app to say who it is and how to reach its owner, and blocks those that don't. */
    private readonly userAgent: string,
    private readonly loadWaves: (location: Location) => Promise<Map<string, Waves>>,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async getForecast(location: Location): Promise<Forecast> {
    const { timezone } = location;
    if (!timezone) throw new WeatherProviderError("The backup forecast needs the place's time zone");
    const [response, waves] = await Promise.all([
      getJson<MetResponse>(
        this.fetchFn,
        URL_COMPLETE,
        // Their terms ask for at most four decimals, so nearby requests share a cache.
        { lat: location.latitude.toFixed(4), lon: location.longitude.toFixed(4) },
        { "User-Agent": this.userAgent },
      ),
      this.loadWaves(location),
    ]);

    const now = this.now();
    const steps = (response.properties?.timeseries ?? [])
      .map((step, i, all) => ({ ...step, at: Date.parse(step.time), until: Date.parse(all[i + 1]?.time ?? step.time) }))
      // The last step has nothing after it to cover, and the first can already be over.
      .filter((step) => step.until > now);
    const first = steps[0];
    if (!first) throw new WeatherProviderError("Backup forecast response was incomplete");

    const local = localTime(timezone);
    const sun = (date: string) => sunTimes(date, location.latitude, location.longitude);
    const isDay = (at: number) => {
      const { rise, set, alwaysUp } = sun(local(at).slice(0, 10));
      return rise === null || set === null ? alwaysUp : at >= rise && at < set;
    };

    const byDate = new Map<string, typeof steps>();
    for (const step of steps) {
      const date = local(step.at).slice(0, 10);
      byDate.set(date, [...(byDate.get(date) ?? []), step]);
    }

    const days = [...byDate].slice(0, DAYS).map(([date, daySteps]): DayWeather => {
      const { rise, set, alwaysUp } = sun(date);
      const dayStart = daySteps[0]!.at;
      const [lightFrom, lightTo] = rise !== null && set !== null ? [rise, set] : alwaysUp ? [dayStart, dayStart + 24 * HOUR_MS] : [0, 0];
      let precipitationMm = 0;
      let snowfallCm = 0;
      let sunshineMs = 0;
      const temperatures: number[] = [];
      for (const step of daySteps) {
        const details = step.data.instant.details;
        const period = periodOf(step);
        const amount = period?.details?.precipitation_amount ?? 0;
        precipitationMm += amount;
        // Roughly 7 cm of snow per 10 mm of water, the ratio Open-Meteo uses.
        if (conditionFromSymbol(period?.summary.symbol_code) === "SNOW") snowfallCm += amount * 0.7;
        const light = Math.max(0, Math.min(step.until, lightTo) - Math.max(step.at, lightFrom));
        sunshineMs += light * (1 - (details.cloud_area_fraction ?? 0) / 100);
        temperatures.push(details.air_temperature);
        // Six-hour steps would miss the afternoon peak without their own range.
        if (!step.data.next_1_hours) {
          const { air_temperature_max: max, air_temperature_min: min } = step.data.next_6_hours?.details ?? {};
          if (max != null) temperatures.push(max);
          if (min != null) temperatures.push(min);
        }
      }
      const uv = daySteps.map((s) => s.data.instant.details.ultraviolet_index_clear_sky).filter((v) => v != null);
      return {
        date,
        condition: worstCondition(daySteps.map((s) => conditionFromSymbol(periodOf(s)?.summary.symbol_code))),
        tempMaxC: Math.max(...temperatures),
        tempMinC: Math.min(...temperatures),
        precipitationMm,
        precipitationChance: null,
        snowfallCm,
        snowDepthCm: null,
        windMaxKmh: Math.max(...daySteps.map((s) => kmh(s.data.instant.details.wind_speed))),
        sunshineHours: sunshineMs / HOUR_MS,
        uvIndexMax: uv.length ? Math.max(...uv) : null,
        sunrise: rise === null ? null : local(rise),
        sunset: set === null ? null : local(set),
        waves: waves.get(date) ?? null,
      };
    });

    const details = first.data.instant.details;
    return {
      source: { name: "MET Norway", url: "https://www.met.no/en" },
      utcOffsetSeconds: Math.round((Date.parse(`${local(now)}Z`) - Math.floor(now / 60_000) * 60_000) / 1000),
      current: {
        temperatureC: details.air_temperature,
        feelsLikeC: details.apparent_air_temperature ?? details.air_temperature,
        humidity: Math.round(details.relative_humidity),
        windKmh: kmh(details.wind_speed),
        windDirectionDeg: details.wind_from_direction ?? null,
        windGustKmh: details.wind_speed_of_gust == null ? null : kmh(details.wind_speed_of_gust),
        dewPointC: details.dew_point_temperature ?? null,
        pressureHpa: details.air_pressure_at_sea_level ?? null,
        visibilityKm: null,
        uvIndex: details.ultraviolet_index_clear_sky ?? null,
        condition: conditionFromSymbol(periodOf(first)?.summary.symbol_code),
        isDay: isDay(now),
      },
      hours: steps
        .filter((step) => step.data.next_1_hours)
        .slice(0, 24)
        .map((step) => ({
          time: local(step.at),
          temperatureC: step.data.instant.details.air_temperature,
          condition: conditionFromSymbol(step.data.next_1_hours?.summary.symbol_code),
          precipitationChance: null,
          uvIndex: step.data.instant.details.ultraviolet_index_clear_sky ?? null,
          isDay: isDay(step.at),
        })),
      days,
    };
  }
}

const periodOf = (step: Step) => step.data.next_1_hours ?? step.data.next_6_hours;
const kmh = (metresPerSecond: number) => Math.round(metresPerSecond * 36) / 10;

/** Formats a moment as local "YYYY-MM-DDTHH:mm", the shape Open-Meteo uses. */
function localTime(timeZone: string): (at: number) => string {
  const format = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "short" });
  return (at) => format.format(at).replace(" ", "T");
}

/** Symbol codes such as "lightrainshowers_day": https://api.met.no/weatherapi/weathericon/2.0/documentation */
export function conditionFromSymbol(symbol = ""): Condition {
  const name = symbol.split("_")[0]!;
  if (name.includes("thunder")) return "THUNDERSTORM";
  if (name.includes("snow") || name.includes("sleet")) return "SNOW";
  if (name.startsWith("lightrain")) return "DRIZZLE";
  if (name.includes("rain")) return "RAIN";
  if (name === "fog") return "FOG";
  if (name === "clearsky") return "CLEAR";
  if (name === "fair" || name === "partlycloudy") return "PARTLY_CLOUDY";
  return "CLOUDY";
}

const SEVERITY: Condition[] = ["CLEAR", "PARTLY_CLOUDY", "CLOUDY", "FOG", "DRIZZLE", "RAIN", "SNOW", "THUNDERSTORM"];

/** Like Open-Meteo's daily code, a day is named after its most severe weather. */
const worstCondition = (all: Condition[]) => SEVERITY[Math.max(...all.map((c) => SEVERITY.indexOf(c)))]!;
