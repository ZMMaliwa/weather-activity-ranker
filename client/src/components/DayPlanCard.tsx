import type { Activity, DayForecast, RankedActivity } from "../api/place.ts";
import { type DayPlan, planWeek } from "../dayPlan.ts";
import { ACTIVITY_LABELS, conditionLabel, weekday } from "../format.ts";
import { useUnits } from "../state/units.tsx";
import { Card } from "./Card.tsx";
import { ActivityIcon, WeatherIcon } from "./Icons.tsx";

const DO: Record<Activity, string> = {
  SKIING: "Go skiing",
  SURFING: "Go surfing",
  OUTDOOR_SIGHTSEEING: "Go sightseeing outdoors",
  INDOOR_SIGHTSEEING: "Visit a museum, café or shop",
};
const LEVELS: Record<DayPlan["level"], [string, string]> = {
  great: ["Great day for it", "good"],
  okay: ["Okay day for it", "fair"],
  indoors: ["Best choice", "good"],
};
const DAY_NAMES = ["Today", "Tomorrow"];

/** The ranking above in plain words: what to do on each day, and why. */
export function DayPlanCard({ activities, days: forecast }: { activities: RankedActivity[]; days: DayForecast[] }) {
  const { degrees } = useUnits();
  const { days, never } = planWeek(activities, forecast);
  if (days.length === 0) return null;

  return (
    <Card title="What to do each day" icon="calendar" className="area-plan">
      <ol className="plan">
        {days.map(({ day, activity, level, why, also, avoid, outsideIsOkay }) => (
          <li key={day.date} className={`tone-${LEVELS[level][1]}`}>
            <div className="plan-day">
              <h3>{DAY_NAMES[forecast.indexOf(day)] ?? weekday(day.date, "long")}</h3>
              <p>
                <WeatherIcon condition={day.condition} size={22} />
                {conditionLabel(day.condition)}, {degrees(day.tempMaxC)}
              </p>
            </div>
            <span className="activity-badge">
              <ActivityIcon activity={activity} />
            </span>
            <div className="plan-text">
              <p className="plan-do">
                <strong>{DO[activity]}</strong> <span className="plan-level">{LEVELS[level][0]}</span>
              </p>
              <p>{why}</p>
              {outsideIsOkay && <p className="plan-more">Walking around outside is okay too.</p>}
              {also.length > 0 && <p className="plan-more">Also great for {also.map((a) => ACTIVITY_LABELS[a].toLowerCase()).join(" and ")}.</p>}
              {avoid.map((a) => (
                <p key={a.activity} className="plan-more">
                  Not a day for {ACTIVITY_LABELS[a.activity].toLowerCase()}. {a.why}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="plan-notes">
        {never.map((a) => (
          <p key={a.activity}>
            <strong>{ACTIVITY_LABELS[a.activity]}:</strong> {!a.unknown && "not this week. "}
            {a.why}
          </p>
        ))}
        <p>This is based on the weather only. Check local warnings before you go surfing or skiing.</p>
      </div>
    </Card>
  );
}
