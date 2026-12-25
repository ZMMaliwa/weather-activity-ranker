import { useEffect, useState } from "react";
import type { CurrentConditions } from "./api/place.ts";
import { ActivitiesCard } from "./components/ActivitiesCard.tsx";
import { CurrentHero } from "./components/CurrentHero.tsx";
import { DailyCard } from "./components/DailyCard.tsx";
import { DetailsGrid } from "./components/DetailsGrid.tsx";
import { HourlyCard } from "./components/HourlyCard.tsx";
import { PinIcon, SearchIcon } from "./components/Icons.tsx";
import { SearchForm } from "./components/SearchForm.tsx";
import { usePlace } from "./usePlace.ts";

/** Picks the background, so the whole screen reflects the weather at a glance. */
function skyFor(current?: CurrentConditions): string {
  if (!current) return "sky-clear-day";
  const time = current.isDay ? "day" : "night";
  switch (current.condition) {
    case "CLEAR":
    case "PARTLY_CLOUDY":
      return `sky-clear-${time}`;
    case "SNOW":
      return `sky-snow-${time}`;
    case "CLOUDY":
    case "FOG":
      return `sky-cloudy-${time}`;
    default:
      return `sky-rain-${time}`;
  }
}

export function App() {
  const { state, search } = usePlace();
  const [searching, setSearching] = useState(false);
  const place = state.status === "success" ? state.place : null;

  // Close the search bar once a search has gone through.
  useEffect(() => {
    if (state.status === "success") setSearching(false);
  }, [state]);

  const showSearch = searching || !place;
  const sky = skyFor(place?.current);

  useEffect(() => {
    document.body.className = sky;
  }, [sky]);

  return (
    <div className="app">
      <header className="top-bar">
        {place && (
          <h1 className="place-name">
            <PinIcon />
            {place.location.name}
          </h1>
        )}
        {place && (
          <button
            type="button"
            className="icon-button"
            aria-label={searching ? "Close search" : "Search for another place"}
            aria-expanded={searching}
            onClick={() => setSearching((open) => !open)}
          >
            <SearchIcon />
          </button>
        )}
      </header>

      {showSearch && (
        <SearchForm onSearch={search} loading={state.status === "loading"} autoFocus={searching} />
      )}

      <main aria-live="polite" aria-busy={state.status === "loading"}>
        {state.status === "idle" && (
          <section className="welcome">
            <h1>What's the week good for?</h1>
            <p>Search a city or town to see its forecast and how the next 7 days look for skiing, surfing and sightseeing.</p>
          </section>
        )}
        {state.status === "loading" && (
          <p className="status">
            <span className="spinner" aria-hidden="true" /> Checking the forecast for {state.city}…
          </p>
        )}
        {state.status === "notFound" && (
          <p className="status">No place found called "{state.city}". Check the spelling?</p>
        )}
        {state.status === "error" && <p className="status error">{state.message}</p>}
        {place && (
          <>
            <CurrentHero place={place} />
            <HourlyCard hours={place.hourly} />
            <ActivitiesCard activities={place.activities} />
            <DailyCard days={place.daily} />
            <DetailsGrid place={place} />
          </>
        )}
      </main>

      <footer>
        Forecast by <a href="https://open-meteo.com/">Open-Meteo.com</a>
        {place?.current.source === "OpenWeather" && (
          <>
            {" "}
            · Current conditions by <a href="https://openweathermap.org/">OpenWeather</a>
          </>
        )}
      </footer>
    </div>
  );
}
