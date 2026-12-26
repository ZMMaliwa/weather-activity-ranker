import { expect, it } from "vitest";
import type { ActivityId, ActivityScorer } from "../scoring/types.ts";
import type { DayWeather } from "../weather/types.ts";
import { rankActivities } from "./rankActivities.ts";

const forecast = [{ date: "d1" }, { date: "d2" }] as DayWeather[];
const fixed = (id: ActivityId, scores: Record<string, number | null>): ActivityScorer => ({
  id,
  scoreDay: (day) => ({ score: scores[day.date] ?? null, reason: "", explanation: "" }),
});

it("sorts by average, skips unscored days and puts unscorable activities last", () => {
  const ranked = rankActivities(forecast, [
    fixed("SURFING", {}),
    fixed("SKIING", { d1: 0, d2: 0 }),
    fixed("INDOOR_SIGHTSEEING", { d1: 50, d2: 60 }),
    fixed("OUTDOOR_SIGHTSEEING", { d1: 80, d2: null }),
  ]);
  expect(ranked.map((r) => [r.activity, r.averageScore])).toEqual([
    ["OUTDOOR_SIGHTSEEING", 80],
    ["INDOOR_SIGHTSEEING", 55],
    ["SKIING", 0],
    ["SURFING", null],
  ]);
});
