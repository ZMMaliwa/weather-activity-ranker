import type { HourForecast } from "../api/place.ts";
import { clockTime, conditionLabel, degrees } from "../format.ts";
import { DropIcon, WeatherIcon } from "./Icons.tsx";

const COLUMN = 58;
const GRAPH_HEIGHT = 58;
const PAD = 24;

/** A one-line heads-up about rain, like the summary on top of a phone's hourly card. */
function summary(hours: HourForecast[]): string {
  const wet = hours.find((h) => (h.precipitationChance ?? 0) >= 50);
  if (!wet) return "No rain expected in the next 24 hours";
  const when = wet === hours[0] ? "now" : `from ${clockTime(wet.time)}`;
  return `${conditionLabel(wet.condition)} likely ${when}`;
}

export function HourlyCard({ hours }: { hours: HourForecast[] }) {
  if (hours.length === 0) return null;

  const temps = hours.map((h) => h.temperatureC);
  const [min, max] = [Math.min(...temps), Math.max(...temps)];
  const range = max - min || 1;
  const points = temps.map((t, i) => ({
    x: i * COLUMN + COLUMN / 2,
    y: PAD + (1 - (t - min) / range) * (GRAPH_HEIGHT - PAD - 6),
  }));
  const width = hours.length * COLUMN;

  return (
    <section className="card" aria-labelledby="hourly-title">
      <h2 id="hourly-title" className="card-title">
        {summary(hours)}
      </h2>
      <div className="hourly-scroll">
        <div className="hourly" style={{ width }}>
          <ol className="hourly-row">
            {hours.map((hour, i) => (
              <li key={hour.time} style={{ width: COLUMN }}>
                <span className="hourly-time">{i === 0 ? "Now" : clockTime(hour.time)}</span>
                <WeatherIcon condition={hour.condition} isDay={hour.isDay} size={30} />
              </li>
            ))}
          </ol>
          <svg width={width} height={GRAPH_HEIGHT} className="hourly-graph" aria-hidden="true">
            <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} />
            {points.map((p, i) => (
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={3} />
                <text x={p.x} y={p.y - 8}>
                  {degrees(temps[i]!)}
                </text>
              </g>
            ))}
          </svg>
          <ol className="hourly-row hourly-rain" aria-hidden="true">
            {hours.map((hour) => (
              <li key={hour.time} style={{ width: COLUMN }}>
                <DropIcon />
                {hour.precipitationChance ?? 0}%
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
