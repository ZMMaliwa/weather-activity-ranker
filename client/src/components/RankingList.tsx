import type { Activity, CityRanking, DayScore } from "../api/cityRanking.ts";

const LABELS: Record<Activity, string> = {
  SKIING: "Skiing",
  SURFING: "Surfing",
  OUTDOOR_SIGHTSEEING: "Outdoor sightseeing",
  INDOOR_SIGHTSEEING: "Indoor sightseeing",
};

export function RankingList({ ranking }: { ranking: CityRanking }) {
  const { name, region, country } = ranking.location;
  return (
    <section>
      <h2>{[name, region, country].filter(Boolean).join(", ")}</h2>
      <ol className="ranking">
        {ranking.activities.map(({ activity, averageScore, days }) => (
          <li key={activity}>
            <div className="activity-header">
              <h3>{LABELS[activity]}</h3>
              <span className="average">
                {averageScore === null ? "Not available" : `${averageScore}/100`}
              </span>
            </div>
            {averageScore === null ? (
              <p className="reason">{days[0]?.reason}</p>
            ) : (
              <ul className="days">
                {days.map((day) => (
                  <Day key={day.date} day={day} />
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Day({ day }: { day: DayScore }) {
  // The date has no time, so format it as UTC to stop it shifting by a day.
  const label = new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <li>
      <span className="date">{label}</span>
      <span className="bar" aria-hidden="true">
        <span style={{ width: `${day.score ?? 0}%` }} />
      </span>
      <span className="score">{day.score ?? "–"}</span>
      <span className="reason">{day.reason}</span>
    </li>
  );
}
