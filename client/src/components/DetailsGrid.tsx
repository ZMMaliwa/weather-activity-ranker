import type { Place } from "../api/place.ts";
import { uvLevel } from "../format.ts";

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
    { label: "Wind", value: `${Math.round(current.windKmh)} km/h`, detail: windNote(current.windKmh) },
    { label: "Feels like", value: `${Math.round(current.feelsLikeC)}°`, detail: feelsLikeNote(current) },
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

function feelsLikeNote({ temperatureC, feelsLikeC }: Place["current"]): string {
  const gap = feelsLikeC - temperatureC;
  if (gap >= 2) return "Humidity makes it feel warmer";
  if (gap <= -2) return "Wind makes it feel colder";
  return "Similar to the actual temperature";
}

function windNote(kmh: number): string {
  if (kmh < 12) return "Light";
  if (kmh < 30) return "Breezy";
  if (kmh < 50) return "Windy";
  return "Very windy";
}
