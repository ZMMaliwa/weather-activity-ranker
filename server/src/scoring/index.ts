import { indoorSightseeing, outdoorSightseeing } from "./sightseeing.ts";
import { skiing } from "./skiing.ts";
import { surfing } from "./surfing.ts";
import type { ActivityScorer } from "./types.ts";

/** To add an activity: write a scorer, add it here, and extend the GraphQL enum. */
export const scorers: ActivityScorer[] = [
  skiing,
  surfing,
  outdoorSightseeing,
  indoorSightseeing,
];
