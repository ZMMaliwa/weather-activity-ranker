import type { Activity, Condition } from "./api/place.ts";

export const ACTIVITY_LABELS: Record<Activity, string> = {
  SKIING: "Skiing",
  SURFING: "Surfing",
  OUTDOOR_SIGHTSEEING: "Outdoor sightseeing",
  INDOOR_SIGHTSEEING: "Indoor sightseeing",
};

export function conditionLabel(condition: Condition, isDay = true): string {
  switch (condition) {
    case "CLEAR":
      return isDay ? "Sunny" : "Clear";
    case "PARTLY_CLOUDY":
      return "Partly cloudy";
    case "CLOUDY":
      return "Cloudy";
    case "FOG":
      return "Fog";
    case "DRIZZLE":
      return "Drizzle";
    case "RAIN":
      return "Rain";
    case "SNOW":
      return "Snow";
    case "THUNDERSTORM":
      return "Thunderstorms";
  }
}

export const toFahrenheit = (celsius: number) => (celsius * 9) / 5 + 32;

/** A Celsius value shown in either unit, rounded: degrees(24) is "24°", degrees(24, "F") is "75°". */
export const degrees = (celsius: number, unit: "C" | "F" = "C") =>
  `${Math.round(unit === "F" ? toFahrenheit(celsius) : celsius)}°`;

/**
 * Dates come without a time zone and are already local to the place, so read
 * them as UTC. Otherwise the browser's own offset can shift them by a day.
 */
export function weekday(isoDate: string, style: "short" | "long" = "short"): string {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: style,
    timeZone: "UTC",
  });
}

/** "2026-01-01T05:33" → "05:33". The time is already local to the place. */
export const clockTime = (localIsoTime: string) => localIsoTime.slice(11, 16);

export function uvLevel(uv: number): string {
  if (uv < 3) return "Low";
  if (uv < 6) return "Moderate";
  if (uv < 8) return "High";
  if (uv < 11) return "Very high";
  return "Extreme";
}
