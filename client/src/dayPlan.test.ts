import { expect, it } from "vitest";
import type { Activity, DayForecast, RankedActivity } from "./api/place.ts";
import { planWeek } from "./dayPlan.ts";

const forecast = ["2026-01-01", "2026-01-02"].map((date) => ({ date }) as DayForecast);
const scores = (activity: Activity, ...values: (number | null)[]): RankedActivity => ({
  activity,
  averageScore: null,
  days: values.map((score, i) => ({ date: forecast[i]!.date, score, reason: "", explanation: `${activity} ${score}` })),
});

it("picks each day's best activity, whatever won the week", () => {
  const { days } = planWeek([scores("SURFING", 94, 10), scores("OUTDOOR_SIGHTSEEING", 80, 30), scores("INDOOR_SIGHTSEEING", 55, 78)], forecast);
  expect(days[0]).toMatchObject({ activity: "SURFING", level: "great", why: "SURFING 94", also: ["OUTDOOR_SIGHTSEEING"], avoid: [] });
  expect(days[1]).toMatchObject({ activity: "INDOOR_SIGHTSEEING", level: "indoors", why: "OUTDOOR_SIGHTSEEING 30", also: [], outsideIsOkay: false });
  expect(days[1]!.avoid.map((a) => a.why)).toEqual(["SURFING 10"]);
});

it("says once that something doesn't work all week, including when there's no data", () => {
  const { days, never } = planWeek([scores("OUTDOOR_SIGHTSEEING", 60, 65), scores("SKIING", 0, 0), scores("SURFING", null, null)], forecast);
  expect(never).toEqual([
    { activity: "SKIING", why: "SKIING 0", unknown: false },
    { activity: "SURFING", why: "SURFING null", unknown: true },
  ]);
  expect(days.map((d) => [d.level, d.avoid])).toEqual([["okay", []], ["okay", []]]);
});

it("leaves out a day nothing is known about", () => {
  expect(planWeek([scores("SURFING", 80, null)], forecast).days).toHaveLength(1);
});

it("never sends people indoors on a great day for something else", () => {
  const { days } = planWeek([scores("INDOOR_SIGHTSEEING", 85, 60), scores("SKIING", 78, 20), scores("OUTDOOR_SIGHTSEEING", 5, 55)], forecast);
  expect(days[0]).toMatchObject({ activity: "SKIING", level: "great" });
  expect(days[1]).toMatchObject({ activity: "INDOOR_SIGHTSEEING", outsideIsOkay: true });
});
