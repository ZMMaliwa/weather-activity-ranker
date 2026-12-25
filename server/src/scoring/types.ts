import type { DayWeather } from "../weather/types.ts";

export type ActivityId = "SKIING" | "SURFING" | "OUTDOOR_SIGHTSEEING" | "INDOOR_SIGHTSEEING";

export interface DayScore {
  /** 0-100, or null when the activity can't be judged from the data we have. */
  score: number | null;
  reason: string;
}

export interface ActivityScorer {
  id: ActivityId;
  scoreDay(day: DayWeather): DayScore;
}
