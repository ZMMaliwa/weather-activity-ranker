import type { Place } from "../api/place.ts";
import { ActivitiesCard } from "./ActivitiesCard.tsx";
import { DailyCard } from "./DailyCard.tsx";
import { Hero } from "./Hero.tsx";
import { HourlyCard } from "./HourlyCard.tsx";
import {
  FeelsLikeTile,
  HumidityTile,
  PrecipitationTile,
  PressureTile,
  SunTile,
  UvTile,
  VisibilityTile,
  WindTile,
} from "./Tiles.tsx";

/** One place's full forecast. The layout of the grid changes between phone and desktop in CSS. */
export function WeatherView({ place, localMinutes }: { place: Place; localMinutes: number | null }) {
  return (
    <>
      <Hero place={place} localMinutes={localMinutes} />
      <div className="cards">
        {/* The ranking is what the app is for, so it comes first. */}
        <ActivitiesCard activities={place.activities} />
        <HourlyCard hours={place.hourly} days={place.daily} windGustKmh={place.current.windGustKmh} />
        <DailyCard days={place.daily} currentTempC={place.current.temperatureC} />
        <UvTile place={place} />
        {localMinutes !== null && <SunTile place={place} now={localMinutes} />}
        <WindTile place={place} />
        <PrecipitationTile place={place} />
        <FeelsLikeTile place={place} />
        <HumidityTile place={place} />
        <VisibilityTile place={place} />
        <PressureTile place={place} />
      </div>
      <footer className="attribution">
        Weather for {place.location.name}. Forecast by <a href="https://open-meteo.com/">Open-Meteo.com</a>
        {place.current.source === "OpenWeather" && (
          <>
            , current conditions by <a href="https://openweathermap.org/">OpenWeather</a>
          </>
        )}
        .
      </footer>
    </>
  );
}
