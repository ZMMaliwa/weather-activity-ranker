import { useState } from "react";
import type { DayScore, RankedActivity } from "../api/place.ts";
import { weekVerdict } from "../details.ts";
import { ACTIVITY_LABELS, weekday } from "../format.ts";
import { ActivityIcon, Glyph } from "./Icons.tsx";

/** Colour follows the score, so a glance is enough to tell good from bad. */
function scoreTone(score: number | null): string {
  if (score === null) return "none";
  if (score >= 70) return "good";
  if (score >= 40) return "fair";
  return "poor";
}

function bestDay(days: DayScore[]): DayScore | null {
  return days.reduce<DayScore | null>(
    (best, day) => (day.score !== null && (best === null || day.score > (best.score ?? -1)) ? day : best),
    null,
  );
}

function bestDayLine(days: DayScore[]): string | undefined {
  const best = bestDay(days);
  return best && best.score! > 0 ? `Best on ${weekday(best.date, "long")} · ${best.reason}` : days[0]?.reason;
}

/** A score out of 100 as a ring, filled in the score's colour. */
function ScoreRing({ score, size }: { score: number; size: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="score-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx={50} cy={50} r={radius} className="score-ring-track" />
        <circle
          cx={50}
          cy={50}
          r={radius}
          className="score-ring-fill"
          strokeDasharray={`${(score / 100) * circumference} ${circumference}`}
        />
      </svg>
      <span className="score-ring-value">
        {score}
        <small>/100</small>
      </span>
    </span>
  );
}

function DayScores({ label, days }: { label: string; days: DayScore[] }) {
  const best = bestDay(days);
  return (
    <ol className="activity-days" aria-label={`${label} by day`}>
      {days.map((day) => (
        <li
          key={day.date}
          title={day.reason}
          className={`tone-${scoreTone(day.score)} ${day === best ? "best" : ""}`}
        >
          <span className="bar">
            <span style={{ height: `${Math.max(day.score ?? 0, 4)}%` }} />
          </span>
          <span className="activity-day-score">{day.score ?? "–"}</span>
          <span className="muted">{weekday(day.date)}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * The point of the app, so it gets the most room: the week's verdict and top
 * pick up front with its day-by-day scores, then the rest of the ranking.
 */
export function ActivitiesCard({ activities }: { activities: RankedActivity[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const top = activities[0]?.averageScore != null ? activities[0] : null;
  const rest = top ? activities.slice(1) : activities;
  const verdict = weekVerdict(activities);

  return (
    <section id="week" className="card area-activities week" aria-labelledby="week-title">
      <h2 id="week-title" className="card-title">
        <Glyph name="star" size={14} />
        What the week is good for
      </h2>

      {top && (
        <div className={`spotlight tone-${scoreTone(top.averageScore)}`}>
          <div className="spotlight-head">
            <span className="activity-badge large">
              <ActivityIcon activity={top.activity} />
            </span>
            <span className="spotlight-text">
              <span className="spotlight-kicker">Top pick</span>
              <span className="spotlight-name activity-name">{ACTIVITY_LABELS[top.activity]}</span>
              {verdict && <span className="spotlight-verdict">{verdict}</span>}
              <span className="muted">{bestDayLine(top.days)}</span>
            </span>
            <ScoreRing score={top.averageScore!} size={84} />
          </div>
          <DayScores label={ACTIVITY_LABELS[top.activity]} days={top.days} />
        </div>
      )}

      <ol className="activities" start={top ? 2 : 1}>
        {rest.map((activity, i) => {
          const { averageScore, days } = activity;
          const label = ACTIVITY_LABELS[activity.activity];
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
                <span className="activity-rank">{i + (top ? 2 : 1)}</span>
                <span className="activity-badge">
                  <ActivityIcon activity={activity.activity} />
                </span>
                <span className="activity-text">
                  <span className="activity-name">{label}</span>
                  <span className="muted">{available ? bestDayLine(days) : days[0]?.reason}</span>
                </span>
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
              {expanded && <DayScores label={label} days={days} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
