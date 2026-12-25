import type { Place } from "../api/place.ts";
import { clockTime, uvLevel } from "../format.ts";

export function DetailsGrid({ place }: { place: Place }) {
  const { current } = place;
  const today = place.daily[0];
  const tiles = [
    today?.uvIndexMax != null && {
      label: "UV index",
      value: uvLevel(today.uvIndexMax),
      detail: `Peaks at ${Math.round(today.uvIndexMax)}`,
    },
    { label: "Humidity", value: `${current.humidity}%`, detail: current.humidity > 70 ? "Muggy" : "Comfortable" },
    { label: "Wind", value: `${Math.round(current.windKmh)} km/h`, detail: current.windKmh > 30 ? "Breezy" : "Light" },
    today?.sunrise &&
      today.sunset && {
        label: "Sunrise",
        value: clockTime(today.sunrise),
        detail: `Sunset ${clockTime(today.sunset)}`,
      },
  ].filter((tile) => !!tile);

  return (
    <section className="details" aria-label="Today's details">
      {tiles.map((tile) => (
        <div key={tile.label} className="card tile">
          <span className="muted">{tile.label}</span>
          <strong>{tile.value}</strong>
          <span className="muted">{tile.detail}</span>
        </div>
      ))}
    </section>
  );
}
