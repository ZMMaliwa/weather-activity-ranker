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

/**
 * The forecast's one-word condition is the day's worst moment, so a sunny day can
 * be labelled "Drizzle". Naming both stops the two from seeming to disagree.
 */
function describeDryDay({ condition, tempMaxC }: DayWeather, sunny: boolean): string {
  const sky = !sunny ? "It will be cloudy" : condition === "CLOUDY" ? "It will be a mix of sun and cloud" : "It will be mostly sunny";
  const passing =
    condition === "FOG"
      ? ", with some fog"
      : condition === "DRIZZLE" || condition === "RAIN" || condition === "THUNDERSTORM"
        ? ", with a little rain at times"
        : condition === "SNOW"
          ? ", with a little snow at times"
          : ", and mostly dry";
  const feel = tempMaxC < 15 ? "It will be cool, so dress warmly." : tempMaxC > 30 ? "It will be hot, so take water." : "The temperature will be comfortable.";
  return `${sky}${passing}. ${feel}`;
}

export const outdoorSightseeing: ActivityScorer = {
  id: "OUTDOOR_SIGHTSEEING",
  scoreDay(day) {
    const { dry, mild, calm, sunny, overall } = outdoorComfort(day);
    const score = toScore(overall);

    if (dry < 0.5) return { score, reason: "Rain or snow likely to interrupt", explanation: "Rain or snow is likely to spoil time outside." };
    if (mild < 0.5) {
      return day.tempMaxC > 28
        ? { score, reason: "Very hot", explanation: "It will be too hot to enjoy being outside for long." }
        : { score, reason: "Very cold", explanation: "It will be too cold to enjoy being outside for long." };
    }
    if (calm < 0.4) return { score, reason: "Strong wind", explanation: "Strong wind will make it unpleasant outside." };
    return { score, reason: sunny > 0.5 ? "Dry, mild and sunny" : "Dry but cloudy", explanation: describeDryDay(day, sunny > 0.5) };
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
      explanation:
        overall < 0.5
          ? "The weather isn't good for being outside, so visit a museum, café or shop."
          : "Museums, cafés and shops are fine in any weather.",
    };
  },
};
