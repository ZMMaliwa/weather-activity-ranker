import type { DayWeather } from "../weather/types.ts";
import { ramp, toScore } from "./ramp.ts";
import type { ActivityScorer } from "./types.ts";

/** How pleasant it is to walk around outside, with each factor from 0 to 1. */
function outdoorComfort(day: DayWeather) {
  const dry = ramp(day.precipitationMm, 12, 0.5);
  const mild = Math.min(ramp(day.tempMaxC, 0, 18), ramp(day.tempMaxC, 40, 28));
  const calm = ramp(day.windMaxKmh, 60, 20);
  const sunny = ramp(day.sunshineHours, 0, 8);
  // Rain and extreme temperatures spoil a day however sunny it is, so they multiply.
  const overall = dry * mild * (0.5 + 0.3 * sunny + 0.2 * calm);
  return { dry, mild, calm, sunny, overall };
}

export const outdoorSightseeing: ActivityScorer = {
  id: "OUTDOOR_SIGHTSEEING",
  scoreDay(day) {
    const { dry, mild, calm, sunny, overall } = outdoorComfort(day);
    const score = toScore(overall);

    if (dry < 0.5) return { score, reason: "Rain or snow likely to interrupt" };
    if (mild < 0.5) return { score, reason: day.tempMaxC > 28 ? "Very hot" : "Very cold" };
    if (calm < 0.4) return { score, reason: "Strong wind" };
    return { score, reason: sunny > 0.5 ? "Dry, mild and sunny" : "Dry but cloudy" };
  },
};

export const indoorSightseeing: ActivityScorer = {
  id: "INDOOR_SIGHTSEEING",
  scoreDay(day) {
    // Museums are fine in any weather, hence the floor of 50. They gain appeal
    // as the outdoors loses it, up to 90.
    const { overall } = outdoorComfort(day);
    const score = toScore(0.5 + 0.4 * (1 - overall));
    return {
      score,
      reason: overall < 0.5 ? "Better inside than out" : "Fine, but it's nice outside",
    };
  },
};
