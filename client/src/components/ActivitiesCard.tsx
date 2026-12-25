import { useState } from "react";
import type { RankedActivity } from "../api/place.ts";
import { ACTIVITY_LABELS, weekday } from "../format.ts";
import { ActivityIcon } from "./Icons.tsx";

/** Colour follows the score, so a glance is enough to tell good from bad. */
function scoreTone(score: number | null): string {
  if (score === null) return "none";
  if (score >= 70) return "good";
  if (score >= 40) return "fair";
  return "poor";
}

function bestDay(activity: RankedActivity) {
  return activity.days.reduce<RankedActivity["days"][number] | null>(
    (best, day) => (day.score !== null && (best === null || day.score > (best.score ?? -1)) ? day : best),
    null,
  );
}

export function ActivitiesCard({ activities }: { activities: RankedActivity[] }) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="card" aria-labelledby="activities-title">
      <h2 id="activities-title" className="card-title">
        What the week is good for
      </h2>
      <ol className="activities">
        {activities.map((activity, rank) => {
          const { averageScore, days } = activity;
          const label = ACTIVITY_LABELS[activity.activity];
          const best = bestDay(activity);
          const expanded = open === activity.activity;
          const available = averageScore !== null;
          return (
            <li key={activity.activity} className={`activity tone-${scoreTone(averageScore)}`}>
              <button
                type="button"
                className="activity-row"
                aria-expanded={available ? expanded : undefined}
                disabled={!available}
                onClick={() => setOpen(expanded ? null : activity.activity)}
              >
                <span className="activity-badge">
                  <ActivityIcon activity={activity.activity} />
                </span>
                <span className="activity-text">
                  <span className="activity-name">{label}</span>
                  <span className="muted">
                    {!available
                      ? days[0]?.reason
                      : best && best.score! > 0
                        ? `Best on ${weekday(best.date, "long")} · ${best.reason}`
                        : days[0]?.reason}
                  </span>
                </span>
                {rank === 0 && available && <span className="chip">Top pick</span>}
                <span className="activity-score">
                  {available ? (
                    <>
                      {averageScore}
                      <small>/100</small>
                    </>
                  ) : (
                    "Not available"
                  )}
                </span>
              </button>
              {expanded && (
                <ol className="activity-days" aria-label={`${label} by day`}>
                  {days.map((day) => (
                    <li key={day.date} title={day.reason} className={`tone-${scoreTone(day.score)}`}>
                      <span className="bar">
                        <span style={{ height: `${Math.max(day.score ?? 0, 4)}%` }} />
                      </span>
                      <span className="activity-day-score">{day.score ?? "–"}</span>
                      <span className="muted">{weekday(day.date)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
