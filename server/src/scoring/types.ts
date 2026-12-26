import type { DayWeather } from "../weather/types.ts";

export type ActivityId = "SKIING" | "SURFING" | "OUTDOOR_SIGHTSEEING" | "INDOOR_SIGHTSEEING";

export interface DayScore {
  /** 0-100, or null when the activity can't be judged from the data we have. */
  score: number | null;
  /** A few words, shown beside the score. */
  reason: string;
  /** A whole sentence for someone who never looks at the score. */
  explanation: string;
}

export interface ActivityScorer {
  id: ActivityId;
  scoreDay(day: DayWeather): DayScore;
}
