import type { Condition } from "./api/place.ts";

export type Phase = "dawn" | "day" | "dusk" | "night";
export type Weather = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "storm" | "snow";

/** Everything the background needs to draw, worked out from the weather and the local time. */
export interface SkyScene {
  phase: Phase;
  weather: Weather;
  /** How much of the sky is cloud, from 0 to 1. Its colour comes from the time of day and weather. */
  cloudCover: number;
  precipitation: "none" | "drizzle" | "rain" | "storm" | "snow";
  stars: boolean;
  sun: boolean;
  moon: boolean;
  lightning: boolean;
}

/** How long either side of sunrise and sunset counts as dawn or dusk. */
const TWILIGHT_MINUTES = 40;

/** "2026-01-01T05:33" or "05:33" → minutes after midnight. */
export function minutesOfDay(time: string): number {
  const hhmm = time.includes("T") ? time.slice(11, 16) : time;
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** The place's own wall-clock time, whatever time zone the browser is in. */
export function localMinutes(utcOffsetSeconds: number, now = Date.now()): number {
  const local = new Date(now + utcOffsetSeconds * 1000);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/**
 * In polar day or night there's no real sunrise or sunset: the times are missing,
 * or Open-Meteo reports both as midnight.
 */
export function hasSunriseAndSunset(
  sunrise: string | null | undefined,
  sunset: string | null | undefined,
): sunrise is string {
  return !!sunrise && !!sunset && minutesOfDay(sunset) > minutesOfDay(sunrise);
}

export function phaseOf(
  nowMinutes: number,
  sunrise: string | null | undefined,
  sunset: string | null | undefined,
  isDayFallback: boolean,
): Phase {
  if (!hasSunriseAndSunset(sunrise, sunset)) return isDayFallback ? "day" : "night";
  const rise = minutesOfDay(sunrise);
  const set = minutesOfDay(sunset!);
  if (Math.abs(nowMinutes - rise) <= TWILIGHT_MINUTES) return "dawn";
  if (Math.abs(nowMinutes - set) <= TWILIGHT_MINUTES) return "dusk";
  return nowMinutes > rise && nowMinutes < set ? "day" : "night";
}

const WEATHER: Record<Condition, Weather> = {
  CLEAR: "clear",
  PARTLY_CLOUDY: "partly",
  CLOUDY: "cloudy",
  FOG: "fog",
  DRIZZLE: "drizzle",
  RAIN: "rain",
  THUNDERSTORM: "storm",
  SNOW: "snow",
};

export function sceneFor(condition: Condition, phase: Phase): SkyScene {
  const weather = WEATHER[condition];
  const dark = phase === "night";
  const clearish = weather === "clear" || weather === "partly";
  return {
    phase,
    weather,
    cloudCover: { clear: 0, partly: 0.29, cloudy: 0.66, fog: 0.55, drizzle: 0.74, rain: 0.8, storm: 0.86, snow: 0.7 }[weather],
    precipitation:
      weather === "drizzle" || weather === "rain" || weather === "storm" || weather === "snow" ? weather : "none",
    stars: dark && clearish,
    sun: !dark && clearish,
    moon: dark && clearish,
    lightning: weather === "storm",
  };
}

/** The scene for a place right now, from the bits of its data that matter. */
export function sceneAt(
  current: { condition: Condition; isDay: boolean },
  today: { sunrise: string | null; sunset: string | null } | undefined,
  utcOffsetSeconds: number,
  now = Date.now(),
): SkyScene {
  const phase = phaseOf(localMinutes(utcOffsetSeconds, now), today?.sunrise, today?.sunset, current.isDay);
  return sceneFor(current.condition, phase);
}
