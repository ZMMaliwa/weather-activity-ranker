import type { Place } from "../api/place.ts";
import { conditionLabel, degrees } from "../format.ts";
import { WeatherIcon } from "./Icons.tsx";

function clock(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function CurrentHero({ place, localMinutes }: { place: Place; localMinutes: number | null }) {
  const { current, daily, location } = place;
  const today = daily[0];
  return (
    <section className="hero" aria-label="Current conditions">
      <div className="hero-main">
        <p className="hero-temp">{degrees(current.temperatureC)}</p>
        <WeatherIcon condition={current.condition} isDay={current.isDay} size={112} className="hero-icon" />
      </div>
      <p className="hero-condition">{conditionLabel(current.condition, current.isDay)}</p>
      <p className="hero-meta">
        {today && (
          <span>
            {degrees(today.tempMaxC)} / {degrees(today.tempMinC)}
          </span>
        )}
        <span>Feels like {degrees(current.feelsLikeC)}</span>
      </p>
      <p className="hero-region">
        {[location.region, location.country].filter(Boolean).join(", ")}
        {localMinutes !== null && <> · {clock(localMinutes)} local time</>}
      </p>
    </section>
  );
}
