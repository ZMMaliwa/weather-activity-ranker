import type { DayForecast } from "../api/place.ts";
import { degrees, weekday } from "../format.ts";
import { DropIcon, WeatherIcon } from "./Icons.tsx";

export function DailyCard({ days }: { days: DayForecast[] }) {
  return (
    <section className="card" aria-labelledby="daily-title">
      <h2 id="daily-title" className="card-title">
        7-day forecast
      </h2>
      <ol className="daily">
        {days.map((day, i) => (
          <li key={day.date}>
            <span className="daily-day">{i === 0 ? "Today" : weekday(day.date, "long")}</span>
            <span className="daily-rain">
              {(day.precipitationChance ?? 0) > 0 && (
                <>
                  <DropIcon />
                  {day.precipitationChance}%
                </>
              )}
            </span>
            <WeatherIcon condition={day.condition} size={30} />
            <span className="daily-temps">
              <span>{degrees(day.tempMaxC)}</span>
              <span className="muted">{degrees(day.tempMinC)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
