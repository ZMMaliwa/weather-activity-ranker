import type { DayForecast } from "../api/place.ts";
import { temperatureColor } from "../details.ts";
import { weekday } from "../format.ts";
import { useUnits } from "../state/units.tsx";
import { Card } from "./Card.tsx";
import { WeatherIcon } from "./Icons.tsx";

interface Props {
  days: DayForecast[];
  currentTempC: number;
}

/**
 * Each day's low-to-high bar sits on a scale shared by the whole week, so you
 * can compare days at a glance. Today also gets a dot for the current temperature.
 */
export function DailyCard({ days: forecast, currentTempC }: Props) {
  const { degrees } = useUnits();
  // Stretch today to include the live reading, which can fall outside the daily range.
  const days = forecast.map((day, i) =>
    i === 0
      ? { ...day, tempMaxC: Math.max(day.tempMaxC, currentTempC), tempMinC: Math.min(day.tempMinC, currentTempC) }
      : day,
  );
  const weekLow = Math.min(...days.map((d) => d.tempMinC));
  const weekHigh = Math.max(...days.map((d) => d.tempMaxC));
  const span = weekHigh - weekLow || 1;
  const at = (celsius: number) => ((celsius - weekLow) / span) * 100;

  return (
    <Card title={`${days.length}-day forecast`} icon="calendar" className="area-daily">
      <ol className="daily">
        {days.map((day, i) => (
          <li key={day.date}>
            <span className="daily-day">{i === 0 ? "Today" : weekday(day.date)}</span>
            <span className="daily-icon">
              <WeatherIcon condition={day.condition} size={26} />
              {(day.precipitationChance ?? 0) >= 20 && <span className="chance">{day.precipitationChance}%</span>}
            </span>
            <span className="daily-low">{degrees(day.tempMinC)}</span>
            <span className="range" aria-hidden="true">
              <span
                className="range-fill"
                style={{
                  left: `${at(day.tempMinC)}%`,
                  width: `${Math.max(at(day.tempMaxC) - at(day.tempMinC), 4)}%`,
                  background: `linear-gradient(90deg, ${temperatureColor(day.tempMinC)}, ${temperatureColor(day.tempMaxC)})`,
                }}
              />
              {i === 0 && (
                <span
                  className="range-now"
                  style={{ left: `${Math.min(Math.max(at(currentTempC), 0), 100)}%` }}
                />
              )}
            </span>
            <span className="daily-high">{degrees(day.tempMaxC)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
