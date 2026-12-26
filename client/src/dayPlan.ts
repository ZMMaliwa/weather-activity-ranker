import type { Activity, DayForecast, RankedActivity } from "./api/place.ts";

/** What to do on one day, in words. No scores: the ranking card has those. */
export interface DayPlan {
  day: DayForecast;
  activity: Activity;
  /** "great" from 70 and "okay" from 40, the same lines the ranking's colours use. "indoors" when nothing outside is great. */
  level: "great" | "okay" | "indoors";
  why: string;
  /** Other activities the day is great for, best first. */
  also: Activity[];
  /** When staying in is best but going out would be all right too. */
  outsideIsOkay: boolean;
  /** Activities to leave for another day, each with the reason. */
  avoid: { activity: Activity; why: string }[];
}

export interface WeekPlan {
  days: DayPlan[];
  /** Activities that don't work on any day, said once rather than seven times. `unknown` means there's no data, not bad conditions. */
  never: { activity: Activity; why: string; unknown: boolean }[];
}

const GREAT = 70;
const OKAY = 40;

export function planWeek(activities: RankedActivity[], forecast: DayForecast[]): WeekPlan {
  const never = activities.filter((a) => a.days.length > 0 && a.days.every((d) => (d.score ?? 0) < OKAY));
  const possible = activities.filter((a) => !never.includes(a));

  const days = forecast.flatMap((day): DayPlan[] => {
    const scored = possible
      .flatMap(({ activity, days }) => {
        const found = days.find((d) => d.date === day.date);
        return found && found.score !== null ? [{ activity, score: found.score, why: found.explanation }] : [];
      })
      .sort((a, b) => b.score - a.score);
    // Museums are open on a powder day too. Indoors is the fallback, not a rival, so
    // it only comes first when nothing outside is great, whatever its score.
    const outside = scored.filter((o) => o.activity !== "INDOOR_SIGHTSEEING");
    const indoors = scored.find((o) => o.activity === "INDOOR_SIGHTSEEING");
    const best = outside[0] && (outside[0].score >= GREAT || !indoors || outside[0].score > indoors.score) ? outside[0] : indoors;
    if (!best) return [];
    // The reason to stay in is what it's like outside.
    const outdoors = activities.find((a) => a.activity === "OUTDOOR_SIGHTSEEING")?.days.find((d) => d.date === day.date);
    const stayIn = best === indoors;
    const others = outside.filter((o) => o !== best && !(stayIn && o.activity === "OUTDOOR_SIGHTSEEING"));
    return [
      {
        day,
        activity: best.activity,
        level: stayIn ? "indoors" : best.score >= GREAT ? "great" : "okay",
        why: stayIn ? (outdoors?.explanation ?? best.why) : best.why,
        outsideIsOkay: stayIn && (outdoors?.score ?? 0) >= OKAY,
        also: others.filter((o) => o.score >= GREAT).map((o) => o.activity),
        avoid: others.filter((o) => o.score < OKAY).map(({ activity, why }) => ({ activity, why })),
      },
    ];
  });
  return { days, never: never.map(({ activity, days }) => ({
      activity,
      why: days[0]!.explanation,
      unknown: days.every((d) => d.score === null),
    })) };
}
