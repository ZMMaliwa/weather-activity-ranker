import type { ActivityId, ActivityScorer, DayScore } from "../scoring/types.ts";
import type { DayWeather } from "../weather/types.ts";

export interface RankedActivity {
  activity: ActivityId;
  /** Average over the days that could be scored, or null if none could. */
  averageScore: number | null;
  days: (DayScore & { date: string })[];
}

/** Scores every activity for every day, best first. Unscorable activities go last. */
export function rankActivities(forecast: DayWeather[], scorers: ActivityScorer[]): RankedActivity[] {
  return scorers
    .map((scorer) => {
      const days = forecast.map((day) => ({ date: day.date, ...scorer.scoreDay(day) }));
      return { activity: scorer.id, averageScore: average(days.map((d) => d.score)), days };
    })
    .sort((a, b) => (b.averageScore ?? -1) - (a.averageScore ?? -1));
}

function average(scores: (number | null)[]): number | null {
  const known = scores.filter((s) => s !== null);
  if (known.length === 0) return null;
  return Math.round(known.reduce((sum, s) => sum + s, 0) / known.length);
}
