import type { DayForecast, HourForecast } from "../api/place.ts";
import { hourlyItems, hourlySummary } from "../details.ts";
import { clockTime } from "../format.ts";
import { useUnits } from "../state/units.tsx";
import { Glyph, WeatherIcon } from "./Icons.tsx";

interface Props {
  hours: HourForecast[];
  days: DayForecast[];
  windGustKmh: number | null;
}

export function HourlyCard({ hours, days, windGustKmh }: Props) {
  const { degrees } = useUnits();
  if (hours.length === 0) return null;
  return (
    <section className="card area-hourly" aria-label="Hourly forecast">
      <p className="hourly-summary">{hourlySummary(hours, windGustKmh)}</p>
      {/* Scrolls sideways, so swipes here mustn't also switch places. */}
      <ol className="hourly" data-no-swipe>
        {hourlyItems(hours, days).map((item) =>
          item.kind === "hour" ? (
            <li key={item.hour.time}>
              <span className="hourly-label">{item.isNow ? "Now" : item.hour.time.slice(11, 13)}</span>
              <span className="hourly-icon">
                <WeatherIcon condition={item.hour.condition} isDay={item.hour.isDay} size={28} />
                {(item.hour.precipitationChance ?? 0) >= 20 && (
                  <span className="chance">{item.hour.precipitationChance}%</span>
                )}
              </span>
              <span className="hourly-temp">{degrees(item.hour.temperatureC)}</span>
            </li>
          ) : (
            <li key={`${item.event}-${item.time}`} className="hourly-sun">
              <span className="hourly-label">{clockTime(item.time)}</span>
              <span className="hourly-icon">
                <Glyph name={item.event} size={24} />
              </span>
              <span className="hourly-temp">{item.event === "sunrise" ? "Sunrise" : "Sunset"}</span>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
