import type { DayForecast, HourForecast, RankedActivity } from "./api/place.ts";
import { ACTIVITY_LABELS, clockTime, weekday } from "./format.ts";

/** Pure helpers that turn numbers into the short sentences shown on the detail tiles. */

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function compassPoint(degrees: number): string {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]!;
}

export function windNote(kmh: number): string {
  if (kmh < 6) return "Calm";
  if (kmh < 20) return "Light breeze";
  if (kmh < 39) return "Breezy";
  if (kmh < 62) return "Strong wind";
  return "Gale force";
}

export function feelsLikeNote(actualC: number, feelsLikeC: number): string {
  const gap = feelsLikeC - actualC;
  if (gap >= 2) return "Humidity is making it feel warmer.";
  if (gap <= -2) return "Wind is making it feel cooler.";
  return "Similar to the actual temperature.";
}

export function visibilityNote(km: number): string {
  if (km >= 10) return "Perfectly clear view.";
  if (km >= 5) return "Light haze is affecting visibility.";
  if (km >= 1) return "Haze is reducing visibility.";
  return "Fog is limiting visibility.";
}

export function visibilityLevel(km: number): string {
  if (km >= 10) return "Clear";
  if (km >= 5) return "Light haze";
  if (km >= 1) return "Hazy";
  return "Foggy";
}

export function humidityNote(percent: number): string {
  if (percent >= 85) return "Very humid. The air feels heavy.";
  if (percent >= 65) return "Humid, but comfortable.";
  if (percent >= 35) return "Comfortable humidity.";
  return "Dry air. Stay hydrated.";
}

export function pressureNote(hpa: number): string {
  if (hpa < 1000) return "Low pressure. Unsettled weather is likely.";
  if (hpa > 1025) return "High pressure. Settled weather is likely.";
  return "Normal pressure.";
}

/** "Use sun protection until 16:00", based on the hours today with a UV index of 3 or more. */
export function uvNote(hours: HourForecast[]): string {
  const today = hours[0]?.time.slice(0, 10);
  const strong = hours.filter((h) => h.time.startsWith(today ?? "") && (h.uvIndex ?? 0) >= 3);
  const first = strong[0];
  const last = strong[strong.length - 1];
  if (!first || !last) return "Low for the rest of the day.";
  const until = `${String(Number(last.time.slice(11, 13)) + 1).padStart(2, "0")}:00`;
  return first === hours[0] ? `Use sun protection until ${until}.` : `Use sun protection ${clockTime(first.time)}–${until}.`;
}

export function precipitationNote(days: DayForecast[]): string {
  const next = days.slice(1).find((d) => d.precipitationMm >= 1);
  if (!next) return `None expected in the next ${days.length} days.`;
  return `${Math.round(next.precipitationMm)} mm expected on ${weekday(next.date, "long")}.`;
}

/** A colour for a temperature, cold blue through to hot red, like the range bars on a phone. */
const TEMPERATURE_STOPS: [number, [number, number, number]][] = [
  [-10, [94, 92, 230]],
  [0, [100, 210, 255]],
  [10, [48, 209, 160]],
  [18, [165, 220, 60]],
  [24, [255, 214, 10]],
  [30, [255, 159, 10]],
  [38, [255, 69, 58]],
];

export function temperatureColor(celsius: number): string {
  const stops = TEMPERATURE_STOPS;
  if (celsius <= stops[0]![0]) return rgb(stops[0]![1]);
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i]!;
    const [t0, c0] = stops[i - 1]!;
    if (celsius <= t1) {
      const f = (celsius - t0) / (t1 - t0);
      return rgb(c0.map((v, j) => v + (c1[j]! - v) * f) as [number, number, number]);
    }
  }
  return rgb(stops[stops.length - 1]![1]);
}

const rgb = ([r, g, b]: [number, number, number]) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;

export type HourlyItem =
  | { kind: "hour"; hour: HourForecast; isNow: boolean }
  | { kind: "sun"; event: "sunrise" | "sunset"; time: string };

/** The next 24 hours with sunrise and sunset slotted in where they fall. */
export function hourlyItems(hours: HourForecast[], days: DayForecast[]): HourlyItem[] {
  const first = hours[0]?.time;
  const last = hours[hours.length - 1]?.time;
  const items: HourlyItem[] = hours.map((hour, i) => ({ kind: "hour", hour, isNow: i === 0 }));
  if (!first || !last) return items;

  for (const day of days.slice(0, 2)) {
    for (const event of ["sunrise", "sunset"] as const) {
      const time = day[event];
      // Skip polar days and nights, where both are reported as midnight.
      if (!time || day.sunrise === day.sunset) continue;
      if (time > first && time <= `${last.slice(0, 13)}:59`) items.push({ kind: "sun", event, time });
    }
  }
  const timeOf = (item: HourlyItem) => (item.kind === "hour" ? item.hour.time : item.time);
  return items.sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
}

/** A one-line forecast summary for the top of the hourly card. */
export function hourlySummary(hours: HourForecast[], windGustKmh: number | null): string {
  const wet = hours.find((h) => (h.precipitationChance ?? 0) >= 50);
  const gusts = windGustKmh != null && windGustKmh >= 30 ? ` Wind gusts are up to ${Math.round(windGustKmh)} km/h.` : "";
  if (!wet) return `No rain expected in the next 24 hours.${gusts}`;
  const what = { DRIZZLE: "Drizzle", SNOW: "Snow", THUNDERSTORM: "Thunderstorms" }[wet.condition as string] ?? "Rain";
  const when = wet === hours[0] ? "now" : `around ${clockTime(wet.time)}`;
  return `${what} expected ${when}.${gusts}`;
}

/** The one-line takeaway for the week, from the top-ranked activity. Null when nothing could be scored. */
export function weekVerdict(activities: RankedActivity[]): string | null {
  const top = activities.find((a) => a.averageScore !== null);
  if (!top || top.averageScore === null) return null;
  const label = ACTIVITY_LABELS[top.activity];
  // Indoor sightseeing only wins when the weather outside is poor, so say that.
  if (top.activity === "INDOOR_SIGHTSEEING") return "Best spent indoors this week";
  if (top.averageScore >= 70) return `Great week for ${label.toLowerCase()}`;
  if (top.averageScore >= 40) return `Decent week for ${label.toLowerCase()}`;
  return `Tough week. ${label} is your best bet`;
}
